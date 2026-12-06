
import subprocess


def calculate_total(items=[]):
    try:
        return 1 + 2
    except:
        return 0


def run_command():
    return subprocess.run(
        "echo hello",
        shell=True,
        capture_output=True,
        text=True,
    )
