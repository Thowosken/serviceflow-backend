
from rest_framework import viewsets, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.exceptions import ValidationError

from .models import (
    Perfil,
    Usuario,
    Cliente,
    Categoria,
    Servico,
    Observacao
)

from .serializers import (
    PerfilSerializer,
    UsuarioSerializer,
    ClienteSerializer,
    CategoriaSerializer,
    ServicoSerializer,
    ServicoTecnicoSerializer,
    ObservacaoSerializer,
    LoginSerializer
)

from .authentication import gerar_token
from .passwords import verificar_senha

from .permissions import (
    IsAdminOrReadOnly,
    IsAdminOrAtendenteOrReadOnly,
    IsServicoPermission,
    IsObservacaoPermission,
    obter_perfil
)


class LoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"]
        senha = serializer.validated_data["senha"]

        try:
            usuario = Usuario.objects.select_related("perfil").get(
                email__iexact=email
            )
        except Usuario.DoesNotExist:
            return Response(
                {"detail": "E-mail ou senha inválidos."},
                status=status.HTTP_401_UNAUTHORIZED
            )

        if not verificar_senha(senha, usuario.senha):
            return Response(
                {"detail": "E-mail ou senha inválidos."},
                status=status.HTTP_401_UNAUTHORIZED
            )

        token = gerar_token(usuario)

        return Response({
            "token": token,
            "usuario": {
                "id": usuario.id,
                "nome": usuario.nome,
                "email": usuario.email,
                "perfil": usuario.perfil.nome if usuario.perfil else None
            }
        })


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        usuario = request.user

        return Response({
            "id": usuario.id,
            "nome": usuario.nome,
            "email": usuario.email,
            "perfil": usuario.perfil.nome if usuario.perfil else None
        })


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        return Response(
            {"detail": "Logout realizado com sucesso."},
            status=status.HTTP_200_OK
        )


class PerfilViewSet(viewsets.ModelViewSet):
    queryset = Perfil.objects.all()
    serializer_class = PerfilSerializer
    permission_classes = [IsAuthenticated, IsAdminOrReadOnly]


class UsuarioViewSet(viewsets.ModelViewSet):
    queryset = Usuario.objects.select_related("perfil").all()
    serializer_class = UsuarioSerializer
    permission_classes = [IsAuthenticated, IsAdminOrReadOnly]


class ClienteViewSet(viewsets.ModelViewSet):
    queryset = Cliente.objects.all()
    serializer_class = ClienteSerializer
    permission_classes = [
        IsAuthenticated,
        IsAdminOrAtendenteOrReadOnly
    ]


class CategoriaViewSet(viewsets.ModelViewSet):
    queryset = Categoria.objects.all()
    serializer_class = CategoriaSerializer
    permission_classes = [IsAuthenticated, IsAdminOrReadOnly]


class ServicoViewSet(viewsets.ModelViewSet):
    queryset = Servico.objects.all()
    serializer_class = ServicoSerializer
    permission_classes = [IsAuthenticated, IsServicoPermission]

    def get_queryset(self):
        perfil = obter_perfil(self.request.user)
        queryset = Servico.objects.select_related(
            "cliente",
            "categoria",
            "criado_por",
            "tecnico"
        )

        if perfil == "tecnico":
            return queryset.filter(tecnico_id=self.request.user.id)

        return queryset

    def get_serializer_class(self):
        if obter_perfil(self.request.user) == "tecnico":
            return ServicoTecnicoSerializer

        return ServicoSerializer

    def perform_create(self, serializer):
        if obter_perfil(self.request.user) == "atendente":
            serializer.save(criado_por=self.request.user)
        else:
            serializer.save()


class ObservacaoViewSet(viewsets.ModelViewSet):
    queryset = Observacao.objects.all()
    serializer_class = ObservacaoSerializer
    permission_classes = [IsAuthenticated, IsObservacaoPermission]

    def get_queryset(self):
        perfil = obter_perfil(self.request.user)
        queryset = Observacao.objects.select_related(
            "servico",
            "usuario",
            "servico__tecnico"
        )

        if perfil == "tecnico":
            return queryset.filter(
                servico__tecnico_id=self.request.user.id
            )

        return queryset

    def perform_create(self, serializer):
        usuario = self.request.user
        perfil = obter_perfil(usuario)
        servico = serializer.validated_data.get("servico")

        if perfil == "tecnico":
            if not servico or servico.tecnico_id != usuario.id:
                raise ValidationError({
                    "servico": "Você só pode registrar observações nos seus próprios serviços."
                })

        serializer.save(usuario=usuario)