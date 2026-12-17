import pytest
from httpx import ASGITransport, AsyncClient

from app import app, lifespan

pytestmark = pytest.mark.anyio


@pytest.fixture(scope="module")
def anyio_backend():
    return "asyncio"


@pytest.fixture(scope="module")
async def client():
    async with (
        lifespan(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as connection,
    ):
        yield connection


async def test_assets(client):
    for path in [
        "/",
        "/static/app.js",
        "/static/plot.js",
        "/static/styles.css",
        "/static/mark.svg",
    ]:
        assert (await client.get(path)).status_code == 200


async def test_compute(client):
    formulas = ["y=x", "sin(", "X=[0,1,2]", "Y=[1,3,5]", "mean(Y)", "hist(X)", "scatter(X,Y)"]
    res = await client.post("/api/calculate", json={"rows": [{"text": t} for t in formulas]})
    assert res.status_code == 200
    rows = res.json()["rows"]
    assert rows[0]["paths"] and "error" in rows[1]
    assert rows[4]["value"] == 3 and rows[5]["bars"]
    assert rows[6]["line"] == {"slope": 2, "intercept": 1, "r2": 1}


async def test_bad_request(client):
    for data in [{"rows": [], "view": {"scale": 0}}, {"rows": [{}]}, {"rows": "oops"}]:
        assert (await client.post("/api/calculate", json=data)).status_code == 422
    assert (await client.post("/api/calculate", json={"rows": []})).status_code == 200


async def test_many_rows_are_isolated(client):
    rows = [{"text": f"y=x+{i}"} for i in range(60)]
    rows.insert(16, {"text": "arctan(1/0)"})
    rows.append({"text": "((((("})
    reply = await client.post("/api/calculate", json={"rows": rows, "view": {"width": 380}})
    assert reply.status_code == 200
    result = reply.json()["rows"]
    assert len(result) == len(rows)
    assert [i for i, row in enumerate(result) if "error" in row] == [16, 61]
    assert all(r["paths"] for r in result if "error" not in r)
