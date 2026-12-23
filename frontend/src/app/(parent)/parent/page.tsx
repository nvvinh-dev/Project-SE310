import { redirect } from "next/navigation";

// SCR-PAR-01 không có nội dung riêng: chuyển tới màn đầu menu như Admin, Giáo viên, Y tế (ui-screens.md §11 mục 1)
export default function ParentRoot() {
  redirect("/parent/attendance");
}
