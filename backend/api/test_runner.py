
from django.test.runner import DiscoverRunner
from django.db import connections

from .models import (
    Perfil,
    Usuario,
    Cliente,
    Categoria,
    Servico,
    Observacao,
)


class ServiceFlowTestRunner(DiscoverRunner):

    def setup_databases(self, **kwargs):
        old_config = super().setup_databases(**kwargs)

        connection = connections["default"]

        modelos = [
            Perfil,
            Usuario,
            Cliente,
            Categoria,
            Servico,
            Observacao,
        ]

        with connection.schema_editor() as schema_editor:
            tabelas_existentes = connection.introspection.table_names()

            for modelo in modelos:
                nome_tabela = modelo._meta.db_table

                if nome_tabela not in tabelas_existentes:
                    schema_editor.create_model(modelo)
                    tabelas_existentes.append(nome_tabela)

        return old_config