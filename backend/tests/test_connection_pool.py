from app.database import connection as connection_module


class FakePool:
    def __init__(self):
        self.acquired = 0
        self.closed = []

    def acquire(self):
        self.acquired += 1
        return f"connection-{self.acquired}"

    def close(self, force):
        self.closed.append(force)


def test_get_connection_reuses_the_pool_for_the_same_datasource(monkeypatch):
    pool = FakePool()
    created = []
    connection_module.close_connection_pools()
    monkeypatch.setattr(
        connection_module.oracledb,
        "create_pool",
        lambda **kwargs: created.append(kwargs) or pool,
    )

    first = connection_module.get_connection("OPS_Projetos")
    second = connection_module.get_connection("OPS_Projetos")

    assert (first, second) == ("connection-1", "connection-2")
    assert len(created) == 1
    assert created[0]["min"] == 1
    assert created[0]["max"] == 10


def test_close_connection_pools_closes_every_created_pool(monkeypatch):
    pool = FakePool()
    connection_module.close_connection_pools()
    monkeypatch.setattr(connection_module.oracledb, "create_pool", lambda **_: pool)
    connection_module.get_connection("OPS")

    connection_module.close_connection_pools()

    assert pool.closed == [True]
