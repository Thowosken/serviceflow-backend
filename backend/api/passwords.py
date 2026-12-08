import secrets

from django.contrib.auth.hashers import check_password, identify_hasher


def verificar_senha(senha_informada, senha_armazenada):
    """
    Verifica senhas antigas em texto puro e hashes Django.

    Não altera o banco de dados.
    """

    try:
        identify_hasher(senha_armazenada)

        return check_password(
            senha_informada,
            senha_armazenada
        )

    except ValueError:
        return secrets.compare_digest(
            senha_informada,
            senha_armazenada
        )