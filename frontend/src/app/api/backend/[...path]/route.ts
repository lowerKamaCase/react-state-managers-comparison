import { NextResponse } from 'next/server';

const TIMEOUT_MS = 8_000;

function allowedPath(parts: string[]): string | null {
  if (
    parts[0] !== 'cars' ||
    parts.length < 1 ||
    parts.length > 4 ||
    parts.some((part) => !part || part.includes('..'))
  )
    return null;
  if (parts.length === 1) return 'cars';
  if (parts.length === 2) return `cars/${encodeURIComponent(parts[1])}`;
  if (parts.length === 3 && parts[2] === 'preparation-tasks')
    return `cars/${encodeURIComponent(parts[1])}/preparation-tasks`;
  if (parts.length === 4 && parts[2] === 'preparation-tasks')
    return `cars/${encodeURIComponent(parts[1])}/preparation-tasks/${encodeURIComponent(parts[3])}`;
  return null;
}

async function handle(
  request: Request,
  context: { params: Promise<{ path?: string[] }> },
) {
  const { path = [] } = await context.params;
  const backendPath = allowedPath(path);
  if (!backendPath)
    return NextResponse.json(
      { message: 'Path is not allowed' },
      { status: 404 },
    );

  const baseUrl = process.env.API_BASE_URL ?? 'http://127.0.0.1:3101/api';
  const target = `${baseUrl.replace(/\/$/, '')}/${backendPath}${new URL(request.url).search}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const headers = new Headers();
    const contentType = request.headers.get('content-type');
    if (contentType) headers.set('content-type', contentType);
    const editLockToken = request.headers.get('x-edit-lock-token');
    if (editLockToken) headers.set('x-edit-lock-token', editLockToken);
    const body = request.method === 'GET' ? undefined : await request.text();
    const response = await fetch(target, {
      method: request.method,
      headers,
      body,
      signal: controller.signal,
      cache: 'no-store',
    });
    if (
      response.status === 204 ||
      response.status === 205 ||
      response.status === 304
    )
      return new NextResponse(null, { status: response.status });
    const responseBody = await response.arrayBuffer();
    const outgoing = new Headers();
    const responseType = response.headers.get('content-type');
    if (responseType) outgoing.set('content-type', responseType);
    return new NextResponse(responseBody, {
      status: response.status,
      headers: outgoing,
    });
  } catch (error) {
    const message =
      error instanceof Error && error.name === 'AbortError'
        ? 'Backend request timed out'
        : 'Backend is unavailable';
    return NextResponse.json({ message }, { status: 502 });
  } finally {
    clearTimeout(timer);
  }
}

export const runtime = 'nodejs';
export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const DELETE = handle;
