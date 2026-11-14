from app.config.settings import Settings
from app.models.execution import Language
from app.services.process_manager import ProcessManager

from .base import Availability, Phase, ResourceLimits, Sandbox, SandboxResult


class SandboxSet:
    """
    Which sandbox executes which language.

    Routing is static configuration: a language assigned to Docker only ever
    runs in Docker. If Docker is unavailable that language is unavailable —
    it never silently falls back to another sandbox.
    """

    def __init__(self, default: Sandbox, overrides: dict[Language, Sandbox] | None = None) -> None:
        self._default = default
        self._overrides = dict(overrides or {})

    def for_language(self, language: Language) -> Sandbox:
        return self._overrides.get(language, self._default)

    def unique(self) -> list[Sandbox]:
        seen: dict[int, Sandbox] = {}
        for sandbox in (self._default, *self._overrides.values()):
            seen.setdefault(id(sandbox), sandbox)
        return list(seen.values())


def create_sandbox(settings: Settings, process_manager: ProcessManager) -> Sandbox:
    """The default sandbox, selected explicitly by EXEC_SANDBOX."""
    if settings.sandbox == "docker":
        from .docker_sandbox import DockerSandbox

        return DockerSandbox(settings, process_manager)
    if settings.sandbox == "unsafe-local":
        from .local_sandbox import UnsafeLocalSandbox

        return UnsafeLocalSandbox(settings, process_manager)
    raise ValueError(f"unknown sandbox kind: {settings.sandbox}")


def create_sandboxes(settings: Settings, process_manager: ProcessManager) -> SandboxSet:
    """
    Default sandbox plus per-language Docker routing (EXEC_DOCKER_LANGUAGES).

    E.g. EXEC_SANDBOX=unsafe-local + EXEC_DOCKER_LANGUAGES=c,cpp,java runs the
    compiled languages in containers while Python/JS stay on the dev host.
    """
    default = create_sandbox(settings, process_manager)
    docker_languages = settings.docker_language_ids
    if not docker_languages or default.kind == "docker":
        return SandboxSet(default)

    from .docker_sandbox import DockerSandbox

    docker = DockerSandbox(settings, process_manager)
    return SandboxSet(default, {Language(lang): docker for lang in docker_languages})


__all__ = [
    "Availability",
    "Phase",
    "ResourceLimits",
    "Sandbox",
    "SandboxResult",
    "SandboxSet",
    "create_sandbox",
    "create_sandboxes",
]
