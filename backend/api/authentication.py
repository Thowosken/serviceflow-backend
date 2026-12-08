from django.core import signing
from django.core.signing import BadSignature, SignatureExpired

from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

from .models import Usuario


TOKEN_SALT = "serviceflow.authentication"
TOKEN_MAX_AGE = 60 * 60 * 8


def gerar_token(usuario):
    """
    Gera um token assinado com validade de 8 horas.
    """

    return signing.dumps(
        {"usuario_id": usuario.id},
        salt=TOKEN_SALT
    )


class UsuarioAuthentication(BaseAuthentication):

    def authenticate(self, request):

        authorization = request.headers.get("Authorization")

        if not authorization:
            return None

        partes = authorization.split()

        if len(partes) != 2 or partes[0].lower() != "bearer":
            raise AuthenticationFailed("Formato de token inválido.")

        token = partes[1]

        try:
            dados = signing.loads(
                token,
                salt=TOKEN_SALT,
                max_age=TOKEN_MAX_AGE
            )

        except SignatureExpired:
            raise AuthenticationFailed("Token expirado.")

        except BadSignature:
            raise AuthenticationFailed("Token inválido.")

        usuario_id = dados.get("usuario_id")

        try:
            usuario = Usuario.objects.select_related("perfil").get(
                id=usuario_id
            )

        except Usuario.DoesNotExist:
            raise AuthenticationFailed("Usuário não encontrado.")

        return usuario, token

    def authenticate_header(self, request):
        return "Bearer"