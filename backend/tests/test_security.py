from app.core.security import hash_password, verify_password


def test_password_hash_is_not_the_plaintext_and_verifies() -> None:
    password = "test-only-password"

    password_hash = hash_password(password)

    assert password_hash != password
    assert verify_password(password_hash, password) is True
    assert verify_password(password_hash, "incorrect-password") is False
