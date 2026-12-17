"""Client-side hybrid cryptography policy definitions.

Note: All RSA private-key operations and AES-256-GCM encryption/decryption
execute locally in the browser via Web Crypto API. The backend never stores
or processes private keys.
"""
