
from django.db import models
from django.db.models.functions import Now


class Perfil(models.Model):
    id = models.AutoField(primary_key=True)
    nome = models.CharField(max_length=50)

    class Meta:
        db_table = "perfis"
        managed = False

    def __str__(self):
        return self.nome


class Usuario(models.Model):
    id = models.AutoField(primary_key=True)
    perfil = models.ForeignKey(
        Perfil,
        on_delete=models.DO_NOTHING,
        db_column="perfil_id",
        null=True,
        blank=True
    )
    nome = models.CharField(max_length=100)
    email = models.CharField(max_length=100)
    senha = models.CharField(max_length=100)

    class Meta:
        db_table = "usuarios"
        managed = False

    def __str__(self):
        return self.nome
    
    @property
    def is_authenticated(self):
        return True

    @property
    def is_anonymous(self):
        return False


class Cliente(models.Model):
    id = models.AutoField(primary_key=True)
    nome = models.CharField(max_length=100)
    email = models.CharField(
        max_length=100,
        null=True,
        blank=True
    )
    telefone = models.CharField(
        max_length=20,
        null=True,
        blank=True
    )

    class Meta:
        db_table = "clientes"
        managed = False

    def __str__(self):
        return self.nome


class Categoria(models.Model):
    id = models.AutoField(primary_key=True)
    nome = models.CharField(max_length=50)

    class Meta:
        db_table = "categorias"
        managed = False

    def __str__(self):
        return self.nome


class Servico(models.Model):
    id = models.AutoField(primary_key=True)
    titulo = models.CharField(max_length=100)
    descricao = models.TextField(
        null=True,
        blank=True
    )
    cliente = models.ForeignKey(
        Cliente,
        on_delete=models.DO_NOTHING,
        db_column="cliente_id",
        null=True,
        blank=True
    )
    categoria = models.ForeignKey(
        Categoria,
        on_delete=models.DO_NOTHING,
        db_column="categoria_id",
        null=True,
        blank=True
    )
    criado_por = models.ForeignKey(
        Usuario,
        on_delete=models.DO_NOTHING,
        db_column="criado_por",
        related_name="servicos_criados",
        null=True,
        blank=True
    )
    tecnico = models.ForeignKey(
        Usuario,
        on_delete=models.DO_NOTHING,
        db_column="tecnico_id",
        related_name="servicos_atribuidos",
        null=True,
        blank=True
    )
    prioridade = models.CharField(
        max_length=20,
        null=True,
        blank=True
    )
    status = models.CharField(
        max_length=20,
        null=True,
        blank=True,
        db_default="ABERTO"
    )
    data_abertura = models.DateField(
        null=True,
        blank=True,
        db_default=Now()
    )

    class Meta:
        db_table = "servicos"
        managed = False

    def __str__(self):
        return self.titulo


class Observacao(models.Model):
    id = models.AutoField(primary_key=True)
    servico = models.ForeignKey(
        Servico,
        on_delete=models.DO_NOTHING,
        db_column="servico_id",
        null=True,
        blank=True
    )
    usuario = models.ForeignKey(
        Usuario,
        on_delete=models.DO_NOTHING,
        db_column="usuario_id",
        null=True,
        blank=True
    )
    texto = models.TextField(
        null=True,
        blank=True
    )
    data_registro = models.DateField(
        null=True,
        blank=True,
        db_default=Now()
    )

    class Meta:
        db_table = "observacoes"
        managed = False

    def __str__(self):
        return f"Observação {self.id}"