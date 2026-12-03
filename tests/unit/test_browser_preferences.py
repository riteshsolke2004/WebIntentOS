import json
from pathlib import Path

from skyvern.webeye.browser_factory import BrowserContextFactory


def test_update_chromium_browser_preferences_escapes_windows_paths(tmp_path: Path) -> None:
    """Ensure Windows backslashes in download_dir remain valid JSON in Preferences."""
    user_data_dir = tmp_path / "profile"
    windows_download_dir = r"E:\WebintentOS\skyvern\downloads\tsk_123"

    BrowserContextFactory.update_chromium_browser_preferences(
        user_data_dir=str(user_data_dir),
        download_dir=windows_download_dir,
    )

    prefs_path = user_data_dir / "Default" / "Preferences"
    assert prefs_path.is_file()

    parsed = json.loads(prefs_path.read_text(encoding="utf-8"))
    assert parsed["download"]["default_directory"] == windows_download_dir
    assert parsed["savefile"]["default_directory"] == windows_download_dir


def test_update_chromium_browser_preferences_supports_posix_paths(tmp_path: Path) -> None:
    """Ensure POSIX paths continue to populate Preferences cleanly."""
    user_data_dir = tmp_path / "profile"
    posix_download_dir = "/tmp/skyvern/downloads/tsk_456"

    BrowserContextFactory.update_chromium_browser_preferences(
        user_data_dir=str(user_data_dir),
        download_dir=posix_download_dir,
    )

    prefs_path = user_data_dir / "Default" / "Preferences"
    parsed = json.loads(prefs_path.read_text(encoding="utf-8"))
    assert parsed["download"]["default_directory"] == posix_download_dir
    assert parsed["savefile"]["default_directory"] == posix_download_dir
