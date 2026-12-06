
import ast
from pathlib import Path


def create_finding(
    rule_id: str,
    title: str,
    message: str,
    line: int,
    severity: str,
    category: str,
) -> dict:
    return {
        "rule_id": rule_id,
        "title": title,
        "message": message,
        "line": line,
        "severity": severity,
        "category": category,
        "source": "static_rule",
    }


def analyze_python_code(code: str) -> dict:
    """
    Analyze Python source code safely using AST.
    Uploaded code is never executed.
    """

    findings = []

    try:
        tree = ast.parse(code)
    except SyntaxError as error:
        findings.append(
            create_finding(
                rule_id="PY001",
                title="Python syntax error",
                message=error.msg,
                line=error.lineno or 1,
                severity="critical",
                category="syntax",
            )
        )

        return {
            "language": "python",
            "success": False,
            "findings": findings,
            "summary": {
                "total": len(findings),
                "critical": 1,
                "high": 0,
                "medium": 0,
                "low": 0,
            },
        }

    for node in ast.walk(tree):

        # Detect bare except clauses.
        if isinstance(node, ast.ExceptHandler) and node.type is None:
            findings.append(
                create_finding(
                    rule_id="PY002",
                    title="Bare except clause",
                    message=(
                        "A bare except catches almost every exception. "
                        "Catch specific exception types instead."
                    ),
                    line=node.lineno,
                    severity="medium",
                    category="code_quality",
                )
            )

        # Detect eval() and exec().
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
            if node.func.id in {"eval", "exec"}:
                findings.append(
                    create_finding(
                        rule_id="PY003",
                        title=f"Use of {node.func.id}()",
                        message=(
                            f"{node.func.id}() can execute dynamically "
                            "provided code. Review the input carefully "
                            "and prefer safer alternatives."
                        ),
                        line=node.lineno,
                        severity="high",
                        category="security",
                    )
                )

        # Detect mutable default arguments.
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            defaults = node.args.defaults
            positional_args = node.args.args[-len(defaults):] if defaults else []

            for argument, default in zip(positional_args, defaults):
                if isinstance(default, (ast.List, ast.Dict, ast.Set)):
                    findings.append(
                        create_finding(
                            rule_id="PY004",
                            title="Mutable default argument",
                            message=(
                                f"Function argument '{argument.arg}' uses "
                                "a mutable default value. Use None and "
                                "initialize it inside the function."
                            ),
                            line=default.lineno,
                            severity="medium",
                            category="code_quality",
                        )
                    )

        # Detect subprocess calls with shell=True.
        if isinstance(node, ast.Call):
            function_name = ""

            if isinstance(node.func, ast.Name):
                function_name = node.func.id
            elif isinstance(node.func, ast.Attribute):
                function_name = node.func.attr

            if function_name in {"run", "Popen", "call", "check_output"}:
                for keyword in node.keywords:
                    if (
                        keyword.arg == "shell"
                        and isinstance(keyword.value, ast.Constant)
                        and keyword.value.value is True
                    ):
                        findings.append(
                            create_finding(
                                rule_id="PY005",
                                title="Subprocess with shell=True",
                                message=(
                                    "Using shell=True can introduce "
                                    "command injection risks when input "
                                    "contains untrusted data."
                                ),
                                line=node.lineno,
                                severity="high",
                                category="security",
                            )
                        )

    summary = {
        "total": len(findings),
        "critical": sum(f["severity"] == "critical" for f in findings),
        "high": sum(f["severity"] == "high" for f in findings),
        "medium": sum(f["severity"] == "medium" for f in findings),
        "low": sum(f["severity"] == "low" for f in findings),
    }

    return {
        "language": "python",
        "success": True,
        "findings": findings,
        "summary": summary,
    }


def analyze_python_file(file_path: Path) -> dict:
    """Read and analyze a saved Python source file."""

    code = file_path.read_text(encoding="utf-8")
    return analyze_python_code(code)
