from cryptography.hazmat.primitives.ciphers.aead import AESGCM
import base64
import os
import hmac
import hashlib
from app.core.config import settings

def encrypt_pii(data: str) -> str:
    if not data: 
        return data
        
    # COMPLIANCE [2026-04-10]: AES-GCM chosen to satisfy HIPAA encryption requirements.
    # It provides both confidentiality and data authenticity, preventing tampering.
    aesgcm = AESGCM(settings.ENCRYPTION_KEY.encode('utf-8'))
    
    # SECURITY: A 12-byte random nonce ensures identical inputs produce different ciphertexts,
    # preventing attackers from inferring patterns from the database.
    nonce = os.urandom(12)
    ciphertext = aesgcm.encrypt(nonce, data.encode('utf-8'), None)
    
    return base64.b64encode(nonce + ciphertext).decode('utf-8')

def decrypt_pii(encrypted_data: str) -> str:
    if not encrypted_data: 
        return encrypted_data
        
    decoded = base64.b64decode(encrypted_data)
    nonce, ciphertext = decoded[:12], decoded[12:]
    
    aesgcm = AESGCM(settings.ENCRYPTION_KEY.encode('utf-8'))
    return aesgcm.decrypt(nonce, ciphertext, None).decode('utf-8')

def get_blind_index(data: str) -> str:
    if not data: 
        return data
        
    # PERFORMANCE & SECURITY [2026-04-10]: HMAC-SHA256 implemented for Blind Indexing.
    # Enables O(1) DB lookups for login/duplicate checks without decrypting the entire table.
    # HMAC prevents Rainbow Table attacks even if the DB is compromised.
    return hmac.new(
        settings.HASH_SALT.encode('utf-8'), 
        data.encode('utf-8'), 
        hashlib.sha256
    ).hexdigest()