"""Recreate the same public Android certificate from the repository signing secret."""
import base64
import datetime
import os
import pathlib
import sys
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa

# These fields and dates form part of the Android update identity. Do not change.
folder = pathlib.Path(sys.argv[1])
try:
    data = base64.b64decode(os.environ.pop("ANDROID_SIGNING_KEY").strip(), validate=True)
    key = serialization.load_der_private_key(data, password=None)
    if not isinstance(key, rsa.RSAPrivateKey) or key.key_size < 3072:
        raise ValueError()
except (KeyError, ValueError, TypeError):
    sys.exit("Invalid ANDROID_SIGNING_KEY. Restore the original private backup.")
name = x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME, "PokeHelper Android")])
cert = (x509.CertificateBuilder().issuer_name(name).subject_name(name)
        .public_key(key.public_key()).serial_number(1)
        .not_valid_before(datetime.datetime(2026, 1, 1, tzinfo=datetime.timezone.utc))
        .not_valid_after(datetime.datetime(2086, 1, 1, tzinfo=datetime.timezone.utc))
        .sign(key, hashes.SHA256()))
fingerprint = cert.fingerprint(hashes.SHA256()).hex()
prior = pathlib.Path("previous-cert.txt")
if prior.exists() and prior.read_text().strip() != fingerprint:
    sys.exit("Signing certificate changed. Restore the original key before publishing.")
(folder / "sign.pk8").write_bytes(data)
(folder / "cert.der").write_bytes(cert.public_bytes(serialization.Encoding.DER))
pathlib.Path("SIGNING-SHA256.txt").write_text(fingerprint + "\n")
