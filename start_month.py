"""새 삼이팡 월별 파일럿의 첫 문서를 준비한다."""
import argparse
from pathlib import Path
from shutil import copyfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("month", type=int, choices=range(3, 13))
parser.add_argument("folder", type=Path)
args = parser.parse_args()
source = Path(__file__).resolve().parent
target = args.folder
if target.exists() and (not target.is_dir() or any(target.iterdir())):
    parser.error("기존 작업을 보존하려면 빈 폴더를 지정하세요.")
target.mkdir(parents=True, exist_ok=True)
copyfile(source / "MONTH_START.md", target / "MONTH_START.md")
copyfile(source / "start_month.py", target / "start_month.py")
record = f"MONTH_{args.month:02}.md"
(target / "AGENTS.md").write_text(
    f"새 제작 전에 [월별 시작 지침](MONTH_START.md)을 먼저 읽고 1개월차를 직접 실행한다. "
    f"[이번 달 적용표]({record})에 차시별 대응을 작성한 뒤 제작한다.\n"
)
lesson_numbers = range(args.month * 12 - 11, args.month * 12 + 1)
rows = [f"| {n} | | | | | | |" for n in lesson_numbers]
(target / record).write_text(
    f"# {args.month}개월차 적용표\n\n[월별 시작 지침](MONTH_START.md)\n\n"
    "| 차시 | 첫 달 참조와 첫 조작 | 복습 | 새 개념 | 무힌트 행동 | 시간 계산·실측 | 화면·청취 검수 |\n"
    "| --- | --- | --- | --- | --- | --- | --- |\n" + "\n".join(rows)
    + "\n\n## 차시별 반복 문제 검수\n\n"
    + "| 차시 | 첫 회·반복 안내 | 말·불빛·이름 | 연타·오답·재시도 | 음성 끝·전환·도착 화면 | 실물 패드·직접 청취 |\n"
    + "| --- | --- | --- | --- | --- | --- |\n"
    + "\n".join(f"| {n} | 대기 | 대기 | 대기 | 대기 | 대기 |" for n in lesson_numbers)
    + "\n\n### 발견한 문제와 재검수\n\n"
    + "| 차시·장면 | 재현 동작 | 기대 결과 | 관찰 결과 | 수정 및 재검수 |\n"
    + "| --- | --- | --- | --- | --- |\n"
)
