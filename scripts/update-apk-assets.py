import base64
import hashlib
import os
import shutil
import struct
import subprocess
import tempfile
import zipfile

APK_PATH = 'public/Digital-Calculator.apk'
TEMP_ZIP_PATH = 'public/Digital-Calculator-unsigned.apk'
FINAL_APK_PATH = 'public/Digital-Calculator-signed.apk'
DIST_DIR = 'dist'
KEY_PATH = 'scripts/apk-debug-key.pem'
CERT_DER_PATH = 'scripts/apk-debug-cert.der'
PUB_DER_PATH = 'scripts/apk-debug-pub.der'

APK_SIG_BLOCK_MAGIC = b'APK Sig Block 42'
APK_SIG_V2_BLOCK_ID = 0x7109871A
SIG_RSA_PKCS1_V1_5_SHA256 = 0x0103
CHUNK_SIZE = 1024 * 1024  # 1 MiB


def ensure_signing_credentials():
    if (
        os.path.exists(KEY_PATH)
        and os.path.exists(CERT_DER_PATH)
        and os.path.exists(PUB_DER_PATH)
    ):
        return
    print('Generating persistent RSA-2048 APK debug signing key & certificate...')
    cert_pem = CERT_DER_PATH + '.pem'
    subprocess.run(
        [
            'openssl',
            'req',
            '-x509',
            '-newkey',
            'rsa:2048',
            '-nodes',
            '-keyout',
            KEY_PATH,
            '-out',
            cert_pem,
            '-days',
            '3650',
            '-subj',
            '/CN=Digital Calculator/O=Digital Calculator/C=IN',
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    subprocess.run(
        ['openssl', 'x509', '-in', cert_pem, '-outform', 'DER', '-out', CERT_DER_PATH],
        check=True,
    )
    pub_pem = subprocess.check_output(
        ['openssl', 'x509', '-in', CERT_DER_PATH, '-inform', 'DER', '-pubkey', '-noout']
    )
    pub_der = subprocess.check_output(
        ['openssl', 'pkey', '-pubin', '-inform', 'PEM', '-outform', 'DER'],
        input=pub_pem,
    )
    with open(PUB_DER_PATH, 'wb') as f:
        f.write(pub_der)
    if os.path.exists(cert_pem):
        os.remove(cert_pem)


def build_aligned_zip_with_v1_signature():
    if not os.path.exists(APK_PATH):
        raise FileNotFoundError(f'{APK_PATH} not found')
    if not os.path.exists(DIST_DIR):
        raise FileNotFoundError(f'{DIST_DIR} not found. Run npm run build first.')

    entries = []  # list of (filename, data, compress_type, date_time, external_attr)
    with zipfile.ZipFile(APK_PATH, 'r') as zin:
        for item in zin.infolist():
            fn = item.filename
            if fn.startswith('assets/public/'):
                continue
            if fn in ('META-INF/MANIFEST.MF', 'META-INF/CERT.SF', 'META-INF/CERT.RSA'):
                continue
            if fn.endswith('/'):
                continue
            data = zin.read(fn)
            # Update Android launcher icons from android/app/src/main/res/mipmap-*/
            if fn.startswith('res/mipmap-') and fn.endswith('.png'):
                # e.g. res/mipmap-xxxhdpi-v4/ic_launcher.png -> android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png
                parts = fn.split('/')
                if len(parts) == 3:
                    density_dir = parts[1].replace('-v4', '')
                    local_icon = os.path.join('android/app/src/main/res', density_dir, parts[2])
                    if os.path.exists(local_icon):
                        with open(local_icon, 'rb') as f:
                            data = f.read()
            entries.append(
                (
                    fn,
                    data,
                    item.compress_type,
                    item.date_time,
                    item.external_attr,
                )
            )

    # Add fresh files from dist/ into assets/public/ (skip .apk and old scratch screenshots)
    for root, _, files in os.walk(DIST_DIR):
        for file in sorted(files):
            if file.endswith('.apk'):
                continue
            file_path = os.path.join(root, file)
            rel_path = os.path.relpath(file_path, DIST_DIR).replace('\\', '/')
            if rel_path.startswith('assets/aistudio/') and file != 'file_00000000b54882088a853e9938cc559b_29deec7b.png':
                continue
            archive_name = 'assets/public/' + rel_path
            with open(file_path, 'rb') as f:
                data = f.read()
            compress = (
                zipfile.ZIP_STORED
                if archive_name.endswith(('.png', '.jpg', '.jpeg', '.webp', '.woff2'))
                else zipfile.ZIP_DEFLATED
            )
            entries.append((archive_name, data, compress, (2026, 12, 2, 12, 0, 0), 0o644 << 16))

    # Build MANIFEST.MF (JAR v1)
    manifest_lines = [
        'Manifest-Version: 1.0',
        'Created-By: Digital Calculator APK Builder',
        '',
    ]
    manifest_entry_blocks = []
    for fn, data, _, _, _ in entries:
        digest = base64.b64encode(hashlib.sha256(data).digest()).decode('ascii')
        block = f'Name: {fn}\r\nSHA-256-Digest: {digest}\r\n'
        manifest_entry_blocks.append((fn, block))
        manifest_lines.append(block)

    manifest_bytes = '\r\n'.join(manifest_lines).encode('utf-8')
    if not manifest_bytes.endswith(b'\r\n\r\n'):
        manifest_bytes += b'\r\n'

    manifest_sha256 = base64.b64encode(hashlib.sha256(manifest_bytes).digest()).decode('ascii')
    sf_lines = [
        'Signature-Version: 1.0',
        f'SHA-256-Digest-Manifest: {manifest_sha256}',
        'Created-By: Digital Calculator APK Builder',
        'X-Android-APK-Signed: 2',
        '',
    ]
    for fn, block in manifest_entry_blocks:
        section_bytes = (block + '\r\n').encode('utf-8')
        sec_digest = base64.b64encode(hashlib.sha256(section_bytes).digest()).decode('ascii')
        sf_lines.append(f'Name: {fn}\r\nSHA-256-Digest: {sec_digest}\r\n')

    sf_bytes = '\r\n'.join(sf_lines).encode('utf-8')
    if not sf_bytes.endswith(b'\r\n\r\n'):
        sf_bytes += b'\r\n'

    # Sign CERT.SF -> CERT.RSA (PKCS#7 DER detached signature)
    with tempfile.NamedTemporaryFile(delete=False) as tmp_sf:
        tmp_sf.write(sf_bytes)
        tmp_sf_path = tmp_sf.name
    try:
        cert_pem_tmp = CERT_DER_PATH + '.sign.pem'
        subprocess.run(
            ['openssl', 'x509', '-in', CERT_DER_PATH, '-inform', 'DER', '-out', cert_pem_tmp],
            check=True,
        )
        cert_rsa_bytes = subprocess.check_output(
            [
                'openssl',
                'cms',
                '-sign',
                '-binary',
                '-nodetach',
                '-noattr',
                '-in',
                tmp_sf_path,
                '-signer',
                cert_pem_tmp,
                '-inkey',
                KEY_PATH,
                '-md',
                'sha256',
                '-outform',
                'DER',
            ]
        )
        if os.path.exists(cert_pem_tmp):
            os.remove(cert_pem_tmp)
    finally:
        if os.path.exists(tmp_sf_path):
            os.remove(tmp_sf_path)

    all_entries = [
        ('META-INF/MANIFEST.MF', manifest_bytes, zipfile.ZIP_DEFLATED, (2026, 12, 2, 12, 0, 0), 0o644 << 16),
        ('META-INF/CERT.SF', sf_bytes, zipfile.ZIP_DEFLATED, (2026, 12, 2, 12, 0, 0), 0o644 << 16),
        ('META-INF/CERT.RSA', cert_rsa_bytes, zipfile.ZIP_DEFLATED, (2026, 12, 2, 12, 0, 0), 0o644 << 16),
    ] + entries

    # Write ZIP with 4-byte alignment on ZIP_STORED entries
    with zipfile.ZipFile(TEMP_ZIP_PATH, 'w') as zout:
        for fn, data, compress, dt, ext_attr in all_entries:
            zinfo = zipfile.ZipInfo(filename=fn, date_time=dt)
            zinfo.compress_type = compress
            zinfo.external_attr = ext_attr
            zinfo.create_system = 0
            if compress == zipfile.ZIP_STORED:
                # Local file header is 30 + len(fn_utf8) + len(extra).
                # Flush fp to inspect exact current byte offset.
                zout.fp.flush()
                cur_pos = zout.fp.tell()
                fn_len = len(fn.encode('utf-8'))
                base_data_offset = cur_pos + 30 + fn_len
                rem = base_data_offset % 4
                if rem != 0:
                    # Extra field header is 4 bytes (tag + size)
                    pad_len = (4 - ((base_data_offset + 4) % 4)) % 4
                    zinfo.extra = struct.pack('<HH', 0xD935, pad_len) + (b'\x00' * pad_len)
            zout.writestr(zinfo, data)


def len_prefixed(data: bytes) -> bytes:
    return struct.pack('<I', len(data)) + data


def chunk_digests(section_bytes: bytes) -> list[bytes]:
    digests = []
    if len(section_bytes) == 0:
        digests.append(hashlib.sha256(b'\xa5' + struct.pack('<I', 0)).digest())
        return digests
    for offset in range(0, len(section_bytes), CHUNK_SIZE):
        chunk = section_bytes[offset : offset + CHUNK_SIZE]
        digests.append(
            hashlib.sha256(b'\xa5' + struct.pack('<I', len(chunk)) + chunk).digest()
        )
    return digests


def sign_v2():
    with open(TEMP_ZIP_PATH, 'rb') as f:
        apk_bytes = f.read()

    # Locate EOCD (zipfile here writes no comment, scan from end for safety)
    eocd_pos = apk_bytes.rfind(b'\x50\x4b\x05\x06')
    if eocd_pos < 0 or len(apk_bytes) - eocd_pos < 22:
        raise ValueError('Could not locate ZIP End of Central Directory')

    cd_offset = struct.unpack_from('<I', apk_bytes, eocd_pos + 16)[0]
    entries_section = apk_bytes[:cd_offset]
    cd_section = apk_bytes[cd_offset:eocd_pos]
    eocd_section = apk_bytes[eocd_pos:]

    # 1. Compute v2 content digest across the 3 sections
    all_chunk_digests = (
        chunk_digests(entries_section)
        + chunk_digests(cd_section)
        + chunk_digests(eocd_section)
    )
    top_buf = b'\x5a' + struct.pack('<I', len(all_chunk_digests)) + b''.join(all_chunk_digests)
    content_digest = hashlib.sha256(top_buf).digest()

    with open(CERT_DER_PATH, 'rb') as f:
        cert_der = f.read()
    with open(PUB_DER_PATH, 'rb') as f:
        pub_der = f.read()

    digests_seq = len_prefixed(
        len_prefixed(struct.pack('<I', SIG_RSA_PKCS1_V1_5_SHA256) + len_prefixed(content_digest))
    )
    certs_seq = len_prefixed(len_prefixed(cert_der))
    attrs_seq = len_prefixed(b'')
    signed_data = digests_seq + certs_seq + attrs_seq

    # Sign signed_data with RSA SHA-256 PKCS#1 v1.5
    sig_bytes = subprocess.check_output(
        ['openssl', 'dgst', '-sha256', '-sign', KEY_PATH],
        input=signed_data,
    )
    signatures_seq = len_prefixed(
        len_prefixed(struct.pack('<I', SIG_RSA_PKCS1_V1_5_SHA256) + len_prefixed(sig_bytes))
    )

    signer = len_prefixed(signed_data) + signatures_seq + len_prefixed(pub_der)
    signers = len_prefixed(len_prefixed(signer))

    # Build APK Signing Block
    pair_payload = struct.pack('<I', APK_SIG_V2_BLOCK_ID) + signers
    pair_entry = struct.pack('<Q', len(pair_payload)) + pair_payload
    block_size_after_first_u64 = len(pair_entry) + 8 + 16
    apk_sig_block = (
        struct.pack('<Q', block_size_after_first_u64)
        + pair_entry
        + struct.pack('<Q', block_size_after_first_u64)
        + APK_SIG_BLOCK_MAGIC
    )

    new_cd_offset = cd_offset + len(apk_sig_block)
    new_eocd = bytearray(eocd_section)
    struct.pack_into('<I', new_eocd, 16, new_cd_offset)

    with open(FINAL_APK_PATH, 'wb') as f:
        f.write(entries_section)
        f.write(apk_sig_block)
        f.write(cd_section)
        f.write(new_eocd)

    shutil.move(FINAL_APK_PATH, APK_PATH)
    if os.path.exists(TEMP_ZIP_PATH):
        os.remove(TEMP_ZIP_PATH)


def verify_apk():
    raw = open(APK_PATH, 'rb').read()
    with zipfile.ZipFile(APK_PATH, 'r') as z:
        assert z.testzip() is None, 'Corrupt ZIP CRC detected!'
        mf = z.read('META-INF/MANIFEST.MF').decode('utf-8')
        assert 'assets/public/index.html' in mf
        idx_sha = base64.b64encode(hashlib.sha256(z.read('assets/public/index.html')).digest()).decode()
        assert idx_sha in mf, 'MANIFEST.MF SHA-256 mismatch!'

        for item in z.infolist():
            if item.compress_type == zipfile.ZIP_STORED:
                off = item.header_offset
                _, _, _, _, _, _, _, _, _, fn_len, ex_len = struct.unpack_from('<IHHHHHIIIHH', raw, off)
                data_off = off + 30 + fn_len + ex_len
                assert data_off % 4 == 0, f'{item.filename} not 4-byte aligned (offset {data_off})'

    eocd_pos = raw.rfind(b'\x50\x4b\x05\x06')
    cd_offset = struct.unpack_from('<I', raw, eocd_pos + 16)[0]
    assert raw[cd_offset - 16 : cd_offset] == APK_SIG_BLOCK_MAGIC, 'Missing v2 magic!'
    size_footer = struct.unpack_from('<Q', raw, cd_offset - 24)[0]
    block_start = cd_offset - size_footer - 8
    size_header = struct.unpack_from('<Q', raw, block_start)[0]
    assert size_header == size_footer, 'APK Sig Block header/footer mismatch!'

    # Verify v2 content digest matches modified EOCD (pointing back to block_start)
    eocd_orig = bytearray(raw[eocd_pos:])
    struct.pack_into('<I', eocd_orig, 16, block_start)
    all_chunks = (
        chunk_digests(raw[:block_start])
        + chunk_digests(raw[cd_offset:eocd_pos])
        + chunk_digests(bytes(eocd_orig))
    )
    top_buf = b'\x5a' + struct.pack('<I', len(all_chunks)) + b''.join(all_chunks)
    recomputed_digest = hashlib.sha256(top_buf).digest()
    assert recomputed_digest in raw[block_start:cd_offset], 'v2 digest verification failed!'


def main():
    print('Updating & signing Digital-Calculator.apk with latest dist/ build...')
    ensure_signing_credentials()
    build_aligned_zip_with_v1_signature()
    sign_v2()
    verify_apk()
    size_mb = os.path.getsize(APK_PATH) / (1024 * 1024)
    print(f'Successfully updated & v1+v2 signed {APK_PATH} ({size_mb:.2f} MB)!')


if __name__ == '__main__':
    main()
