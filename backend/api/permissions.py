
from rest_framework.permissions import BasePermission, SAFE_METHODS


def obter_perfil(usuario):
    if not usuario or not usuario.is_authenticated:
        return None

    if not usuario.perfil:
        return None

    return usuario.perfil.nome.strip().lower()


class IsAdmin(BasePermission):
    message = "Apenas administradores podem realizar esta operação."

    def has_permission(self, request, view):
        return obter_perfil(request.user) == "admin"


class IsAdminOrReadOnly(BasePermission):
    message = "Você não possui permissão para modificar este recurso."

    def has_permission(self, request, view):
        perfil = obter_perfil(request.user)

        if request.method in SAFE_METHODS:
            return perfil in ["admin", "atendente", "tecnico"]

        return perfil == "admin"


class IsAdminOrAtendente(BasePermission):
    message = "Apenas administradores e atendentes podem realizar esta operação."

    def has_permission(self, request, view):
        return obter_perfil(request.user) in ["admin", "atendente"]


class IsAdminOrAtendenteOrReadOnly(BasePermission):
    message = "Você não possui permissão para realizar esta operação."

    def has_permission(self, request, view):
        perfil = obter_perfil(request.user)

        if request.method in SAFE_METHODS:
            return perfil in ["admin", "atendente", "tecnico"]

        return perfil in ["admin", "atendente"]


class IsServicoPermission(BasePermission):
    message = "Você não possui permissão para esta operação."

    def has_permission(self, request, view):
        perfil = obter_perfil(request.user)

        if perfil == "admin":
            return True

        if perfil == "atendente":
            return request.method in SAFE_METHODS or request.method == "POST"

        if perfil == "tecnico":
            if request.method in SAFE_METHODS:
                return True

            # Técnico só pode atualizar o status.
            return (
                request.method == "PATCH"
                and set(request.data.keys()) == {"status"}
            )

        return False

    def has_object_permission(self, request, view, obj):
        perfil = obter_perfil(request.user)

        if perfil == "admin":
            return True

        if perfil == "atendente":
            return request.method in SAFE_METHODS

        if perfil == "tecnico":
            return obj.tecnico_id == request.user.id

        return False


class IsObservacaoPermission(BasePermission):
    message = "Você não possui permissão para esta operação."

    def has_permission(self, request, view):
        perfil = obter_perfil(request.user)

        if perfil == "admin":
            return True

        if perfil in ["atendente", "tecnico"]:
            return request.method in SAFE_METHODS or request.method == "POST"

        return False

    def has_object_permission(self, request, view, obj):
        perfil = obter_perfil(request.user)

        if perfil == "admin":
            return True

        if perfil == "atendente":
            return request.method in SAFE_METHODS

        if perfil == "tecnico":
            return (
                request.method in SAFE_METHODS
                and obj.servico.tecnico_id == request.user.id
            )

        return False