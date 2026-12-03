// Phản chiếu DTO của module lớp (NhaTre.Application/DTOs/Classes). Trường có 3 khối cố định Mầm, Chồi,
// Lá; mỗi khối có nhiều lớp do Admin tạo. Lớp không bị xóa, chỉ lưu trữ (D39 mục 3)

// Khoảng tuổi tính theo tháng, nửa mở: minAgeMonths <= tuổi < maxAgeMonths (BR-CLASS-03)
export interface GradeLevelResponse {
  id: number;
  name: string;
  minAgeMonths: number;
  maxAgeMonths: number;
}

export interface ClassGradeLevelResponse {
  id: number;
  name: string;
}

// userId là id tài khoản giáo viên, cùng giá trị gửi lên khi gán giáo viên chủ nhiệm hay giáo viên phụ
export interface ClassTeacherResponse {
  userId: string;
  fullName: string;
}

// Chỉ lớp đang hoạt động. Khoảng tuổi là của khối. Sĩ số null là không giới hạn (FR-CLASS-04)
export interface ClassResponse {
  id: string;
  name: string;
  gradeLevel: ClassGradeLevelResponse;
  minAgeMonths: number;
  maxAgeMonths: number;
  minCapacity: number | null;
  maxCapacity: number | null;
  childCount: number;
  homeroomTeacher: ClassTeacherResponse | null;
  // Theo thứ tự backend trả; lớp chưa có giáo viên phụ thì là mảng rỗng (FR-CLASS-02)
  assistantTeachers: ClassTeacherResponse[];
}

// Body chung của tạo lớp (POST) và sửa lớp (PUT). Cả 4 trường bắt buộc có mặt ([JsonRequired]); sĩ số
// null là không giới hạn, thiếu trường thì 400 (FR-CLASS-03, FR-CLASS-04)
export interface SaveClassRequest {
  gradeLevelId: number;
  name: string;
  minCapacity: number | null;
  maxCapacity: number | null;
}

// Admin xếp lớp chỉ nhận họ tên, ngày sinh (yyyy-MM-dd) và lớp hiện tại của trẻ (D45, AC-CLASS-04).
// Khóa của trẻ là childId, không phải id
export interface ClassPlacementResponse {
  childId: string;
  fullName: string;
  dateOfBirth: string;
  classId: string | null;
  className: string | null;
}

// null là bỏ giáo viên chủ nhiệm. Trường bắt buộc có mặt trong body ([JsonRequired]): thiếu thì 400
export interface AssignHomeroomTeacherRequest {
  teacherUserId: string | null;
}

// Toàn bộ danh sách giáo viên phụ của lớp sau khi sửa, không phải phần thay đổi; [] là gỡ hết. Id trùng
// nhau hoặc thiếu trường thì 400
export interface AssignAssistantTeachersRequest {
  teacherUserIds: string[];
}

// null là gỡ trẻ khỏi lớp. Trường bắt buộc có mặt trong body ([JsonRequired]): thiếu thì 400
export interface AssignClassRequest {
  classId: string | null;
}

// Xếp tối đa 50 trẻ vào cùng một lớp, tất cả hoặc không (D39 mục 21). Chỉ xếp hoặc chuyển vào lớp, không
// gỡ, nên classId không nhận null. Hai trường bắt buộc có mặt; id trẻ trùng nhau thì 400
export interface BatchAssignClassRequest {
  classId: string;
  childIds: string[];
}
