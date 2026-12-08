
from django.test import TestCase
from django.contrib.auth.hashers import make_password, check_password

from rest_framework.test import APIClient

from .models import Perfil, Usuario


class UsuarioCRUDTests(TestCase):

    @classmethod
    def setUpTestData(cls):
        cls.perfil_admin, _ = Perfil.objects.get_or_create(
            nome="Admin"
        )
        
        cls.perfil_atendente, _ = Perfil.objects.get_or_create(
            nome="Atendente"
        )
        
        cls.perfil_tecnico, _ = Perfil.objects.get_or_create(
            nome="Tecnico"
        )
        
        cls.admin = Usuario.objects.create(
            nome="Administrador Teste",
            email="admin.teste@serviceflow.local",
            senha=make_password("SenhaAdmin123"),
            perfil=cls.perfil_admin
        )

        cls.atendente = Usuario.objects.create(
            nome="Atendente Teste",
            email="atendente.teste@serviceflow.local",
            senha=make_password("SenhaAtendente123"),
            perfil=cls.perfil_atendente
        )

        cls.tecnico = Usuario.objects.create(
            nome="Tecnico Teste",
            email="tecnico.teste@serviceflow.local",
            senha=make_password("SenhaTecnico123"),
            perfil=cls.perfil_tecnico
        )

    def setUp(self):
        self.client = APIClient()

    def autenticar(self, usuario):
        self.client.force_authenticate(user=usuario)

    def test_listar_usuarios(self):
        self.autenticar(self.admin)

        response = self.client.get("/api/usuarios/")

        self.assertEqual(response.status_code, 200)
        self.assertGreaterEqual(len(response.data), 3)

    def test_cadastrar_usuario(self):
        self.autenticar(self.admin)

        dados = {
            "nome": "Novo Usuario",
            "email": "novo@serviceflow.local",
            "perfil": self.perfil_atendente.id,
            "senha": "SenhaNova123"
        }

        response = self.client.post(
            "/api/usuarios/",
            dados,
            format="json"
        )

        self.assertEqual(response.status_code, 201)

        usuario = Usuario.objects.get(
            email="novo@serviceflow.local"
        )

        self.assertTrue(
            check_password("SenhaNova123", usuario.senha)
        )

    def test_consultar_usuario(self):
        self.autenticar(self.admin)

        response = self.client.get(
            f"/api/usuarios/{self.atendente.id}/"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["email"],
            self.atendente.email
        )

    def test_atualizar_usuario(self):
        self.autenticar(self.admin)

        response = self.client.patch(
            f"/api/usuarios/{self.atendente.id}/",
            {"nome": "Atendente Atualizado"},
            format="json"
        )

        self.assertEqual(response.status_code, 200)

        self.atendente.refresh_from_db()

        self.assertEqual(
            self.atendente.nome,
            "Atendente Atualizado"
        )

    def test_excluir_usuario(self):
        self.autenticar(self.admin)

        usuario = Usuario.objects.create(
            nome="Usuario Excluir",
            email="excluir@serviceflow.local",
            senha=make_password("SenhaExcluir123"),
            perfil=self.perfil_atendente
        )

        response = self.client.delete(
            f"/api/usuarios/{usuario.id}/"
        )

        self.assertEqual(response.status_code, 204)

        self.assertFalse(
            Usuario.objects.filter(id=usuario.id).exists()
        )

    def test_atendente_nao_pode_cadastrar_usuario(self):
        self.autenticar(self.atendente)

        response = self.client.post(
            "/api/usuarios/",
            {
                "nome": "Usuario Negado",
                "email": "negado@serviceflow.local",
                "perfil": self.perfil_tecnico.id,
                "senha": "SenhaNegada123"
            },
            format="json"
        )

        self.assertEqual(response.status_code, 403)

    def test_tecnico_nao_pode_cadastrar_usuario(self):
        self.autenticar(self.tecnico)

        response = self.client.post(
            "/api/usuarios/",
            {
                "nome": "Usuario Negado",
                "email": "negado2@serviceflow.local",
                "perfil": self.perfil_tecnico.id,
                "senha": "SenhaNegada123"
            },
            format="json"
        )

        self.assertEqual(response.status_code, 403)

    def test_usuario_sem_autenticacao_nao_pode_listar(self):
        response = self.client.get("/api/usuarios/")

        self.assertEqual(response.status_code, 401)

    def test_email_duplicado_nao_e_permitido(self):
        self.autenticar(self.admin)

        response = self.client.post(
            "/api/usuarios/",
            {
                "nome": "Duplicado",
                "email": self.atendente.email,
                "perfil": self.perfil_tecnico.id,
                "senha": "SenhaDuplicada123"
            },
            format="json"
        )

        self.assertEqual(response.status_code, 400)