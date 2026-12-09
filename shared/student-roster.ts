import type { StudentCalendar } from './student-calendar';
export type StudentStatus = 'ativo' | 'pausado' | 'inativo';
export type StudentEngagement = { monthTotal: number; trainedDays: number; weeklyAverage: number; lastDate: string | null };
export type RosterStudent = { id: string; name: string; email: string; phone: string; status: StudentStatus; accountId: string | null; linkStatus: 'active' | 'unlinked' | 'ended'; avatarUrl: string | null; engagement: StudentEngagement };
export type StudentRoster = { month: string; asOf: string; students: RosterStudent[] };
export type RosterSort = 'name' | 'status' | keyof StudentEngagement;
export const studentStatusLabels = { ativo: 'Ativo', pausado: 'Pausado', inativo: 'Inativo' };
export function engagementFromCalendar(calendar: StudentCalendar): StudentEngagement {
  return { monthTotal: calendar.total, trainedDays: calendar.days.length, weeklyAverage: calendar.overview!.weeklyAverage, lastDate: calendar.overview!.lastDate };
}
export const normalizeStudentSearch = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
export function filterAndSortStudents(students: RosterStudent[], search: string, status: string, sort: RosterSort, descending: boolean) {
  const query = normalizeStudentSearch(search), digits = search.replace(/\D/g, '');
  return students.filter(student => (!status || student.status === status) && (!query || normalizeStudentSearch(student.name).includes(query) || normalizeStudentSearch(student.email).includes(query) || !!digits && /^[\d\s()+.-]+$/.test(search) && student.phone.replace(/\D/g, '').includes(digits)))
    .sort((a,b) => {
      const left = sort === 'name' ? a.name : sort === 'status' ? studentStatusLabels[a.status] : a.engagement[sort];
      const right = sort === 'name' ? b.name : sort === 'status' ? studentStatusLabels[b.status] : b.engagement[sort];
      if (left === null || right === null) return left === right ? a.name.localeCompare(b.name,'pt-BR') || a.id.localeCompare(b.id) : left === null ? 1 : -1;
      const comparison = typeof left === 'number' && typeof right === 'number' ? left-right : String(left).localeCompare(String(right),'pt-BR',{sensitivity:'base'});
      return comparison ? comparison * (descending ? -1 : 1) : a.name.localeCompare(b.name,'pt-BR') || a.id.localeCompare(b.id);
    });
}
