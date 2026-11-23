import fs from "node:fs";
import { NextResponse, type NextRequest } from "next/server";
import { getStudent } from "@/lib/academy/supabase";
import { canOpenCourse, getStudentAccess } from "@/lib/academy/access";
import { getCourse, getDownload } from "@/lib/academy/courses";

// Course templates are only sent to students who have the course.
export async function GET(request: NextRequest, { params }: RouteContext<"/academy/[course]/download/[file]">) {
  const { course: courseSlug, file } = await params;
  const course = getCourse(courseSlug);
  const found = course && getDownload(course, decodeURIComponent(file));
  if (!course || !found) return new NextResponse("Not found", { status: 404 });

  const student = await getStudent();
  if (!student) {
    const login = new URL("/academy/login/", request.url);
    login.searchParams.set("next", `/academy/${course.slug}/`);
    return NextResponse.redirect(login);
  }
  if (!canOpenCourse(await getStudentAccess(student.id), course)) {
    return NextResponse.redirect(new URL(`/academy/${course.slug}/`, request.url));
  }

  return new NextResponse(fs.readFileSync(found.full), {
    headers: {
      "Content-Type": found.type,
      "Content-Disposition": `attachment; filename="${found.download.file}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
