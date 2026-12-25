import importlib
from pathlib import Path

from app import engine, main


def test_seed_path_override(monkeypatch, tmp_path: Path) -> None:
    seed = tmp_path / "configured.csv"
    seed.write_text("unique_id,ds,y,promo\ncustom,2026-01-01,1,false\n")
    monkeypatch.setenv("FORECASTING_SEED_PATH", str(seed))
    importlib.reload(main)
    assert main.SEED_PATH == seed
    seen = []
    monkeypatch.setattr(engine, "evaluate", lambda frame: seen.append(frame) or "evaluated")
    engine.seed_evaluation.cache_clear()
    try:
        assert engine.seed_evaluation() == "evaluated"
        assert seen[0].iloc[0]["unique_id"] == "custom"
    finally:
        engine.seed_evaluation.cache_clear()
        monkeypatch.delenv("FORECASTING_SEED_PATH")
        importlib.reload(main)
