import { expect, it } from "vitest";
import request from "supertest";
import { exerciseVideoSource, exerciseVideoThumbnail, exerciseVideoPlaybackUrl, exerciseVideoWatchUrl, exerciseVideoNavigationAllowed, exerciseVideoPrivatePath } from "../../src/features/personal/exercise-video";
import { createApp } from "../../server/app";
import { createDb } from "../../server/db";
it('restringe vídeos privados à origem e caminho esperados sem credenciais ou query',()=>{
  const path='/api/exercise-videos/'+'a'.repeat(64)+'/'+'b'.repeat(32)+'.mp4',origin='https://localhost';
  expect(exerciseVideoPrivatePath(origin+path,origin)).toBe(path);
  for(const value of ['https://evil.test'+path,'https://u:p@localhost'+path,origin+path+'?token=test',origin+path+'#x',origin+'/api/auth/status'])expect(exerciseVideoPrivatePath(value,origin)).toBeNull();
});
it.each([
  "https://www.youtube.com/watch?v=M7lc1UVf-VE&feature=shared",
  "https://youtu.be/M7lc1UVf-VE?si=ignored",
  "https://m.youtube.com/shorts/M7lc1UVf-VE",
  "https://www.youtube.com/embed/M7lc1UVf-VE",
  "https://youtube.com/live/M7lc1UVf-VE",
])("incorpora link YouTube %s", (url) => {
  expect(exerciseVideoSource(url)).toEqual({
    kind: "youtube",
    url: "https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?playsinline=1&rel=0",
    ...(new URL(url).pathname.startsWith('/shorts/') ? { portrait: true } : {}),
  });
});
it("reconhece vídeo direto e mantém a query de acesso", () => {
  expect(
    exerciseVideoSource("https://example.com/demo.MP4?download=1"),
  ).toEqual({ kind: "file", url: "https://example.com/demo.MP4?download=1" });
});
it.each([
  "",
  "javascript:alert(1)",
  "https://youtube.com.evil.example/watch?v=M7lc1UVf-VE",
  "https://youtube.com/watch?v=invalid",
  "https://youtube.com/watch?v=%22%3E%3Cscript%3E",
  "https://user:pass@example.com/demo.mp4",
  "https://example.com/page",
])("não incorpora URL não suportada %s", (url) => {
  expect(exerciseVideoSource(url)).toBeNull();
});
it("CSP permite o player e mantém restrição de frames", async () => {
  const db = createDb("file::memory:");
  try {
    const result = await request(createApp(db)).get("/");
    expect(result.headers["content-security-policy"]).toContain(
      "frame-src 'self' https://www.youtube-nocookie.com;",
    );
    expect(result.headers["content-security-policy"]).toContain(
      "img-src 'self' data: https: http:;",
    );
    expect(result.headers["content-security-policy"]).toContain(
      "media-src 'self' https: http:",
    );
  } finally {
    await db.$disconnect();
  }
});

it("gera miniatura de YouTube sem carregar o player", () => {
  expect(exerciseVideoThumbnail("https://youtu.be/M7lc1UVf-VE")).toBe("https://i.ytimg.com/vi/M7lc1UVf-VE/mqdefault.jpg");
  expect(exerciseVideoThumbnail("https://youtube.com/shorts/M7lc1UVf-VE")).toBe("https://i.ytimg.com/vi/M7lc1UVf-VE/mqdefault.jpg");
  expect(exerciseVideoThumbnail("https://youtube.com.evil.example/watch?v=M7lc1UVf-VE")).toBeNull();
  expect(exerciseVideoThumbnail("https://example.com/demo.mp4")).toBeNull();
});
it('identifica a origem do player e mantém uma alternativa de reprodução no YouTube',()=>{
  const source=exerciseVideoSource('https://youtu.be/M7lc1UVf-VE')!;
  const url=new URL(exerciseVideoPlaybackUrl(source,'https://tapago.coletivopindorama.com.br/treinos?private=ignored'));
  expect(url.searchParams.get('origin')).toBe('https://tapago.coletivopindorama.com.br');expect(url.searchParams.has('private')).toBe(false);
  expect(exerciseVideoPlaybackUrl(source,'capacitor://localhost')).toBe(source.url);
  expect(exerciseVideoPlaybackUrl({kind:'file',url:'https://example.test/video.mp4'},'https://app.test')).toBe('https://example.test/video.mp4');
  expect(exerciseVideoWatchUrl(source)).toBe('https://www.youtube.com/watch?v=M7lc1UVf-VE');
});
it('permite redirects do mesmo player nativo e bloqueia páginas e hosts externos',()=>{
  const source=exerciseVideoSource('https://youtu.be/M7lc1UVf-VE')!,origin='https://app.test';
  for(const value of ['about:blank',origin+'/',source.url,exerciseVideoPlaybackUrl(source,origin),'https://www.youtube.com/embed/M7lc1UVf-VE?playsinline=1'])expect(exerciseVideoNavigationAllowed(value,source,origin)).toBe(true);
  for(const value of ['https://evil.test/embed/M7lc1UVf-VE','https://www.youtube.com.evil.test/embed/M7lc1UVf-VE','https://www.youtube.com/watch?v=M7lc1UVf-VE','https://www.youtube.com/embed/dQw4w9WgXcQ','javascript:alert(1)','https://u:p@www.youtube.com/embed/M7lc1UVf-VE'])expect(exerciseVideoNavigationAllowed(value,source,origin)).toBe(false);
});
