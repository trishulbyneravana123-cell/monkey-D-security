"""Custom Presidio recognizers covering Personal, Indian, Financial, and Security entities."""

from __future__ import annotations

from typing import List
from presidio_analyzer import Pattern, PatternRecognizer


def build_custom_recognizers() -> List[PatternRecognizer]:
    """Return custom pattern recognizers complementing Presidio built-ins."""
    recognizers: List[PatternRecognizer] = []

    # --- SECURITY INFORMATION ---

    # 1. PEM Private Key Blocks / Headers
    recognizers.append(
        PatternRecognizer(
            supported_entity="PRIVATE_KEY",
            name="PrivateKeyRecognizer",
            patterns=[
                Pattern(
                    name="pem_private_key_header",
                    regex=r"-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----",
                    score=0.98,
                )
            ],
        )
    )

    # 2. Cloud / SaaS API Keys & Secret Keys
    recognizers.append(
        PatternRecognizer(
            supported_entity="API_KEY",
            name="ApiKeyRecognizer",
            patterns=[
                Pattern(name="aws_access_key", regex=r"\bAKIA[0-9A-Z]{16}\b", score=0.95),
                Pattern(name="github_pat", regex=r"\bgh[pousr]_[A-Za-z0-9_]{20,}\b", score=0.95),
                Pattern(name="github_fine_pat", regex=r"\bgithub_pat_[A-Za-z0-9_]{20,}\b", score=0.95),
                Pattern(name="stripe_key", regex=r"\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b", score=0.95),
                Pattern(name="google_api_key", regex=r"\bAIza[0-9A-Za-z\-_]{35}\b", score=0.93),
                Pattern(name="slack_token", regex=r"\bxox[baprs]-[0-9A-Za-z-]{12,}\b", score=0.93),
                Pattern(name="openai_like_key", regex=r"\bsk-[A-Za-z0-9_-]{20,}\b", score=0.90),
                Pattern(
                    name="generic_api_key_assignment",
                    regex=r"(?i)\b(?:api[_-]?key|x-api-key|client[_-]?secret|secret[_-]?key|signing[_-]?secret)\s*[:=]\s*['\"]?([A-Za-z0-9_\-\.]{12,})['\"]?",
                    score=0.84,
                ),
            ],
            context=["api", "key", "secret", "client_secret", "credential", "env"],
        )
    )

    # 3. Access Tokens & JWTs
    recognizers.append(
        PatternRecognizer(
            supported_entity="ACCESS_TOKEN",
            name="AccessTokenRecognizer",
            patterns=[
                Pattern(
                    name="jwt_pattern",
                    regex=r"\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b",
                    score=0.94,
                ),
                Pattern(
                    name="bearer_token",
                    regex=r"(?i)\bBearer\s+[A-Za-z0-9\-._~+/]{16,}=*",
                    score=0.90,
                ),
                Pattern(
                    name="access_token_assignment",
                    regex=r"(?i)\b(?:access[_-]?token|auth[_-]?token|refresh[_-]?token|session[_-]?token)\s*[:=]\s*['\"]?([A-Za-z0-9_\-\.]{12,})['\"]?",
                    score=0.86,
                ),
            ],
            context=["token", "bearer", "oauth", "authorization", "jwt", "session"],
        )
    )

    # 4. Password-like strings & Authentication credentials
    recognizers.append(
        PatternRecognizer(
            supported_entity="PASSWORD_SECRET",
            name="PasswordSecretRecognizer",
            patterns=[
                Pattern(
                    name="password_assignment",
                    regex=r"(?i)\b(?:password|passwd|pwd|passcode|passphrase|pin|cvv|cvc)\s*[:=]\s*['\"]?([^\s,;'\"]{4,48})['\"]?",
                    score=0.85,
                )
            ],
            context=["password", "login", "credentials", "auth", "pin", "cvv", "secret"],
        )
    )

    # 5. Database Connection Strings with Credentials
    recognizers.append(
        PatternRecognizer(
            supported_entity="DB_CONNECTION_STRING",
            name="DbConnectionRecognizer",
            patterns=[
                Pattern(
                    name="db_uri",
                    regex=r"\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|mssql)://[^\s'\"<>]+",
                    score=0.94,
                )
            ],
        )
    )

    # --- INDIAN IDENTIFIERS ---

    # 6. Indian PAN (5 letters, 4 digits, 1 letter; strict 4th-char entity code + contextual fallback)
    recognizers.append(
        PatternRecognizer(
            supported_entity="PAN_NUMBER",
            name="IndianPanRecognizer",
            patterns=[
                Pattern(
                    name="pan_official_format",
                    regex=r"\b[A-Z]{3}[PCHFATBLJG][A-Z][0-9]{4}[A-Z]\b",
                    score=0.84,
                ),
                Pattern(
                    name="pan_generic_format",
                    regex=r"\b[A-Z]{5}[0-9]{4}[A-Z]\b",
                    score=0.60,
                ),
            ],
            context=["pan", "permanent account", "tax", "income tax", "kyc"],
        )
    )

    # 7. Indian Aadhaar-like 12-digit identifier (spaced 4-4-4 or compact 12-digit)
    recognizers.append(
        PatternRecognizer(
            supported_entity="AADHAAR_NUMBER",
            name="IndianAadhaarRecognizer",
            patterns=[
                Pattern(
                    name="aadhaar_spaced",
                    regex=r"\b[2-9][0-9]{3}[\s-][0-9]{4}[\s-][0-9]{4}\b",
                    score=0.74,
                ),
                Pattern(
                    name="aadhaar_compact",
                    regex=r"\b[2-9][0-9]{11}\b",
                    score=0.44,
                ),
            ],
            context=["aadhaar", "aadhar", "uidai", "kyc", "vid", "uid"],
        )
    )

    # 8. Indian IFSC Code (4 uppercase bank code + '0' + 6 alphanumeric branch code)
    recognizers.append(
        PatternRecognizer(
            supported_entity="IFSC_CODE",
            name="IndianIfscRecognizer",
            patterns=[
                Pattern(
                    name="ifsc_format",
                    regex=r"\b[A-Z]{4}0[A-Z0-9]{6}\b",
                    score=0.76,
                )
            ],
            context=["ifsc", "bank", "branch", "neft", "rtgs", "imps", "account"],
        )
    )

    # 9. Indian UPI ID / VPA (no TLD dots on bank handle, e.g., rahul@okicici, merchant@ybl)
    recognizers.append(
        PatternRecognizer(
            supported_entity="UPI_ID",
            name="IndianUpiRecognizer",
            patterns=[
                Pattern(
                    name="known_upi_vpa",
                    regex=r"\b[a-zA-Z0-9._-]{2,64}@(?:okaxis|okicici|okhdfcbank|oksbi|ybl|ibl|axl|paytm|upi|apl|icici|sbi|hdfcbank|barodampay|axisbank|kotak|indus|federal|fbl|jupiteraxis|slice|cred|airtel|jio)\b",
                    score=0.90,
                ),
                Pattern(
                    name="contextual_upi_vpa",
                    regex=r"\b[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,20}\b",
                    score=0.42,
                ),
            ],
            context=["upi", "vpa", "gpay", "phonepe", "paytm", "bhim", "payment"],
        )
    )

    # 10. Indian Phone Numbers (+91 or contextual 10-digit starting 6-9)
    recognizers.append(
        PatternRecognizer(
            supported_entity="PHONE_NUMBER",
            name="IndianPhoneRecognizer",
            patterns=[
                Pattern(
                    name="india_country_code_phone",
                    regex=r"(?<!\d)(?:\+91[\s-]?|91[\s-])[6-9]\d{4}[\s-]?\d{5}(?!\d)",
                    score=0.88,
                ),
                Pattern(
                    name="india_local_mobile_contextual",
                    regex=r"\b[6-9]\d{9}\b",
                    score=0.42,
                ),
            ],
            context=["phone", "mobile", "mob", "tel", "contact", "call", "whatsapp", "cell"],
        )
    )

    # --- FINANCIAL & PERSONAL IDENTIFIERS ---

    # 11. Bank Account Numbers (contextual 9-18 digit numbers)
    recognizers.append(
        PatternRecognizer(
            supported_entity="BANK_ACCOUNT_NUMBER",
            name="BankAccountRecognizer",
            patterns=[
                Pattern(
                    name="contextual_bank_account",
                    regex=r"\b\d{9,18}\b",
                    score=0.38,
                )
            ],
            context=["account", "a/c", "acct", "bank account", "savings", "checking", "ifsc", "beneficiary"],
        )
    )

    # 12. Physical Addresses (street/building/PIN-like address patterns)
    recognizers.append(
        PatternRecognizer(
            supported_entity="PHYSICAL_ADDRESS",
            name="PhysicalAddressRecognizer",
            patterns=[
                Pattern(
                    name="street_address",
                    regex=r"\b\d{1,5}\s+[A-Z][A-Za-z0-9.\s]{2,35}\s(?:Street|St|Avenue|Ave|Road|Rd|Lane|Ln|Boulevard|Blvd|Drive|Dr|Nagar|Marg|Colony|Sector)\b(?:,\s*[A-Za-z\s]{2,25})?(?:\s*-?\s*\d{5,6})?",
                    score=0.76,
                ),
                Pattern(
                    name="indian_pin_address_line",
                    regex=r"(?i)\b(?:flat|house|plot|apt|suite|floor|block|sector)\s*(?:no\.?|#)?\s*[A-Za-z0-9/-]{1,12}[^.\n]{4,60}\b\d{6}\b",
                    score=0.78,
                ),
            ],
            context=["address", "residence", "street", "pin", "pincode", "zip", "location"],
        )
    )

    # 13. US SSN fallback pattern
    recognizers.append(
        PatternRecognizer(
            supported_entity="US_SSN",
            name="StrictSsnRecognizer",
            patterns=[
                Pattern(
                    name="ssn_dashed",
                    regex=r"\b(?!000|666|9\d{2})\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b",
                    score=0.86,
                )
            ],
            context=["ssn", "social security", "tax id", "tin"],
        )
    )

    return recognizers
