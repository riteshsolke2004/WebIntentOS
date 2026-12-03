from __future__ import annotations

import asyncio
from datetime import datetime
from pathlib import Path
import tempfile
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from sqlalchemy.ext.asyncio import async_sessionmaker

from skyvern.forge.sdk.db.agent_db import _build_engine
from skyvern.forge.sdk.db.models import (
    Base,
    OrganizationModel,
    TaskRunModel,
    WorkflowModel,
    WorkflowRunBlockModel,
    WorkflowRunModel,
)
from skyvern.forge.sdk.db.repositories import workflow_runs as workflow_runs_module
from skyvern.forge.sdk.db.repositories.workflow_runs import WorkflowRunsRepository
from skyvern.forge.sdk.schemas.tasks import TaskStatus
from skyvern.forge.sdk.workflow.models.block import BlockType
from skyvern.forge.sdk.workflow.models.workflow import WorkflowRunStatus
from skyvern.schemas.runs import RunType


async def _run_history_and_block_error_checks() -> None:
    with tempfile.TemporaryDirectory() as tmp_dir:
        db_path = Path(tmp_dir) / "test.db"
        engine = _build_engine(f"sqlite+aiosqlite:///{db_path}")
        try:
            async with engine.begin() as conn:
                await conn.run_sync(Base.metadata.create_all)

            session_factory = async_sessionmaker(engine, expire_on_commit=False)
            repo = WorkflowRunsRepository(session_factory=session_factory, debug_enabled=False)

            now = datetime(2026, 12, 3, 12, 0, 0)
            async with session_factory() as session:
                session.add(
                    OrganizationModel(
                        organization_id="o_test",
                        organization_name="WebIntentOS Test",
                    )
                )
                session.add(
                    WorkflowModel(
                        workflow_id="wf_test",
                        workflow_permanent_id="wpid_test",
                        organization_id="o_test",
                        title="Test Workflow",
                        version=1,
                        workflow_definition={"version": 2, "parameters": [], "blocks": []},
                    )
                )
                # Studio/debug-session run (should appear in Task History).
                session.add(
                    WorkflowRunModel(
                        workflow_run_id="wr_studio",
                        workflow_id="wf_test",
                        workflow_permanent_id="wpid_test",
                        organization_id="o_test",
                        status=WorkflowRunStatus.completed.value,
                        debug_session_id="ds_studio",
                        ember_session_id=None,
                        created_at=now,
                    )
                )
                session.add(
                    TaskRunModel(
                        task_run_id="tr_studio",
                        run_id="wr_studio",
                        task_run_type=RunType.workflow_run.value,
                        organization_id="o_test",
                        status=TaskStatus.completed.value,
                        title="Studio Google Search",
                        workflow_permanent_id="wpid_test",
                        debug_session_id="ds_studio",
                        created_at=now,
                    )
                )
                # Internal Ember Copilot draft run (should stay hidden from Task History).
                session.add(
                    WorkflowRunModel(
                        workflow_run_id="wr_ember_draft",
                        workflow_id="wf_test",
                        workflow_permanent_id="wpid_test",
                        organization_id="o_test",
                        status=WorkflowRunStatus.completed.value,
                        debug_session_id="ds_studio",
                        ember_session_id="wcc_draft",
                        created_at=now,
                    )
                )
                session.add(
                    TaskRunModel(
                        task_run_id="tr_ember_draft",
                        run_id="wr_ember_draft",
                        task_run_type=RunType.workflow_run.value,
                        organization_id="o_test",
                        status=TaskStatus.completed.value,
                        title="Internal Draft",
                        workflow_permanent_id="wpid_test",
                        debug_session_id="ds_studio",
                        created_at=now,
                    )
                )
                session.add(
                    WorkflowRunBlockModel(
                        workflow_run_block_id="wrb_err",
                        workflow_run_id="wr_studio",
                        organization_id="o_test",
                        block_type=BlockType.CODE.value,
                        status=WorkflowRunStatus.failed.value,
                        label="search_block",
                        error_codes=["TEST_ERROR"],
                        failure_reason="boom",
                        output={"ok": False},
                        attempt_number=1,
                    )
                )
                await session.commit()

            fake_app = SimpleNamespace(
                AGENT_FUNCTION=SimpleNamespace(hidden_workflow_permanent_ids=AsyncMock(return_value=frozenset()))
            )
            with patch.object(workflow_runs_module, "app", fake_app):
                rows = await repo.get_all_runs_v2(organization_id="o_test")
                assert [row["run_id"] for row in rows] == ["wr_studio"]

                search_rows = await repo.get_all_runs_v2(organization_id="o_test", search_key="Studio")
                assert [row["run_id"] for row in search_rows] == ["wr_studio"]

            block_errors = await repo.get_workflow_run_block_errors(
                workflow_run_id="wr_studio",
                organization_id="o_test",
                attempt_number=1,
                only_error_output=True,
            )
            assert len(block_errors) == 1
            assert block_errors[0].workflow_run_block_id == "wrb_err"
            assert block_errors[0].error_codes == ["TEST_ERROR"]
        finally:
            await engine.dispose()


def test_task_history_includes_studio_runs_and_loads_block_errors() -> None:
    """Verify Studio/debug-session runs appear in Task History and block errors avoid AmbiguousColumnError."""
    asyncio.run(_run_history_and_block_error_checks())
