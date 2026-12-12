import sys
from pdf2docx import Converter


def main() -> int:
    if len(sys.argv) < 3:
        sys.stderr.write("Usage: pdf-to-docx.py <input.pdf> <output.docx>\n")
        return 1

    input_path = sys.argv[1]
    output_path = sys.argv[2]

    cv = None
    try:
        cv = Converter(input_path)
        cv.convert(output_path, start=0, end=None)
        return 0
    except Exception as exc:
        sys.stderr.write(f"pdf2docx conversion failed: {exc}\n")
        return 1
    finally:
        if cv is not None:
            try:
                cv.close()
            except Exception:
                pass


if __name__ == "__main__":
    raise SystemExit(main())
