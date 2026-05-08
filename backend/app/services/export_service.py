import io
import csv
import json
from typing import List

from app.models.test_case import TestCase

try:
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
    from openpyxl.utils import get_column_letter
    OPENPYXL_AVAILABLE = True
except ImportError:
    OPENPYXL_AVAILABLE = False


ZEPHYR_COLUMNS = [
    "Test Case Name",
    "Objective",
    "Precondition",
    "Priority",
    "Component",
    "Labels",
    "Folder",
    "Step Number",
    "Step Description",
    "Test Data",
    "Expected Result",
    "Jira Story Key",
]


def _flatten_to_rows(test_cases: List[TestCase]) -> List[dict]:
    rows = []
    for tc in test_cases:
        labels_str = ", ".join(tc.labels) if tc.labels else ""
        folder = f"/{tc.jiraStoryKey}/{tc.component}" if tc.component else f"/{tc.jiraStoryKey}"

        if not tc.steps:
            rows.append({
                "Test Case Name": tc.testCaseName,
                "Objective": tc.objective,
                "Precondition": tc.preconditions,
                "Priority": tc.priority.value,
                "Component": tc.component,
                "Labels": labels_str,
                "Folder": folder,
                "Step Number": "",
                "Step Description": "",
                "Test Data": "",
                "Expected Result": "",
                "Jira Story Key": tc.jiraStoryKey,
            })
        else:
            for i, step in enumerate(tc.steps):
                row = {
                    "Test Case Name": tc.testCaseName if i == 0 else "",
                    "Objective": tc.objective if i == 0 else "",
                    "Precondition": tc.preconditions if i == 0 else "",
                    "Priority": tc.priority.value if i == 0 else "",
                    "Component": tc.component if i == 0 else "",
                    "Labels": labels_str if i == 0 else "",
                    "Folder": folder if i == 0 else "",
                    "Step Number": step.stepNumber,
                    "Step Description": step.description,
                    "Test Data": step.testData or "",
                    "Expected Result": step.expectedResult,
                    "Jira Story Key": tc.jiraStoryKey if i == 0 else "",
                }
                rows.append(row)
    return rows


def export_csv(test_cases: List[TestCase]) -> bytes:
    rows = _flatten_to_rows(test_cases)
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=ZEPHYR_COLUMNS)
    writer.writeheader()
    writer.writerows(rows)
    return output.getvalue().encode("utf-8-sig")


def export_excel(test_cases: List[TestCase]) -> bytes:
    if not OPENPYXL_AVAILABLE:
        raise RuntimeError("openpyxl is not installed. Install it with: pip install openpyxl")

    rows = _flatten_to_rows(test_cases)
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Test Cases"

    # Header styling
    header_fill = PatternFill(start_color="1F4E79", end_color="1F4E79", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True, size=11)
    header_alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    thin_border = Border(
        left=Side(style="thin"),
        right=Side(style="thin"),
        top=Side(style="thin"),
        bottom=Side(style="thin"),
    )

    ws.append(ZEPHYR_COLUMNS)
    for col_idx, col_name in enumerate(ZEPHYR_COLUMNS, start=1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = header_alignment
        cell.border = thin_border

    # Row styling: alternate colors per test case
    tc_colors = ["EBF5FB", "FDFEFE"]
    current_tc_name = None
    color_idx = 0

    for row_data in rows:
        tc_name = row_data.get("Test Case Name", "")
        if tc_name and tc_name != current_tc_name:
            current_tc_name = tc_name
            color_idx = (color_idx + 1) % 2

        row_values = [row_data[col] for col in ZEPHYR_COLUMNS]
        ws.append(row_values)
        row_num = ws.max_row
        fill = PatternFill(
            start_color=tc_colors[color_idx],
            end_color=tc_colors[color_idx],
            fill_type="solid",
        )
        for col_idx in range(1, len(ZEPHYR_COLUMNS) + 1):
            cell = ws.cell(row=row_num, column=col_idx)
            cell.fill = fill
            cell.border = thin_border
            cell.alignment = Alignment(vertical="top", wrap_text=True)

    # Column widths
    col_widths = [30, 35, 30, 10, 20, 20, 25, 10, 40, 25, 40, 15]
    for i, width in enumerate(col_widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = width

    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions

    # Summary sheet
    ws_summary = wb.create_sheet("Summary")
    ws_summary.append(["Metric", "Value"])
    ws_summary.append(["Total Test Cases", len(test_cases)])
    ws_summary.append(["Total Steps", sum(len(tc.steps) for tc in test_cases)])
    ws_summary.append(["High Priority", sum(1 for tc in test_cases if tc.priority.value == "High")])
    ws_summary.append(["Medium Priority", sum(1 for tc in test_cases if tc.priority.value == "Medium")])
    ws_summary.append(["Low Priority", sum(1 for tc in test_cases if tc.priority.value == "Low")])
    ws_summary.append(["Smoke Tests", sum(1 for tc in test_cases if "smoke" in tc.labels)])
    ws_summary.append(["Regression Tests", sum(1 for tc in test_cases if "regression" in tc.labels)])
    ws_summary.append(["Edge Cases", sum(1 for tc in test_cases if "edge" in tc.labels)])

    for row in ws_summary.iter_rows():
        for cell in row:
            cell.border = thin_border

    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    return output.read()


def export_json(test_cases: List[TestCase]) -> bytes:
    data = [tc.model_dump() for tc in test_cases]
    return json.dumps(data, indent=2, default=str).encode("utf-8")
