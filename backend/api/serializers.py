
from django.contrib.auth.hashers import make_password
from rest_framework import serializers

from .models import (
    Perfil,
    Usuario,
    Cliente,
    Categoria,
    Servico,
    Observacao
)


class PerfilSerializer(serializers.ModelSerializer):
    class Meta:
        model = Perfil
        fields = "__all__"


class UsuarioSerializer(serializers.ModelSerializer):
    senha = serializers.CharField(
        write_only=True,
        required=True,
        trim_whitespace=False,
        min_length=8
    )

    class Meta:
        model = Usuario
        fields = [
            "id",
            "nome",
            "email",
            "perfil",
            "senha",
        ]
        read_only_fields = ["id"]

    def validate_email(self, value):
        usuarios = Usuario.objects.filter(email__iexact=value)

        if self.instance:
            usuarios = usuarios.exclude(id=self.instance.id)

        if usuarios.exists():
            raise serializers.ValidationError(
                "Este e-mail já está cadastrado."
            )

        return value

    def create(self, validated_data):
        validated_data["senha"] = make_password(
            validated_data["senha"]
        )

        return super().create(validated_data)

    def update(self, instance, validated_data):
        senha = validated_data.pop("senha", None)

        if senha:
            instance.senha = make_password(senha)

        return super().update(instance, validated_data)


class ClienteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Cliente
        fields = "__all__"


class CategoriaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Categoria
        fields = "__all__"


class ServicoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Servico
        fields = "__all__"


class ObservacaoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Observacao
        fields = "__all__"


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    senha = serializers.CharField(
        write_only=True,
        trim_whitespace=False
    )

class ServicoTecnicoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Servico
        fields = ["status"]