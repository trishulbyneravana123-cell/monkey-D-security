"""Hybrid cryptography policy specification shared with the frontend Secure Vault."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class HybridCryptoPolicy:
    package_format: str = "PRIVACYX-HYBRID-ENC"
    package_version: str = "1.0"
    key_wrap_algorithm: str = "RSA-OAEP-SHA256"
    content_cipher: str = "AES-256-GCM"
    allowed_rsa_bits: tuple[int, ...] = (2048, 3072)
    nonce_bits: int = 96
    tag_bits: int = 128
    private_keys_server_stored: bool = False


CRYPTO_POLICY = HybridCryptoPolicy()
