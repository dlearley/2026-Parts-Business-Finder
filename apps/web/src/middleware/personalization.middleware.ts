import { NextRequest, NextResponse } from 'next/server';

interface PersonalizationContext {
  userId: string;
  segments: string[];
  appliedRules: string[];
  personalizedData: any;
  theme?: any;
}

export async function personalizationMiddleware(request: NextRequest) {
  const userId = request.cookies.get('userId')?.value;
  const locale = request.cookies.get('locale')?.value || 'en';

  if (!userId) {
    return NextResponse.next();
  }

  const pathname = request.nextUrl.pathname;

  if (pathname.startsWith('/api/') || pathname.startsWith('/_next/')) {
    return NextResponse.next();
  }

  try {
    const contentType = getContentTypeFromPath(pathname);

    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/personalization/context`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId,
          contentType,
          locale,
        }),
      }
    );

    if (response.ok) {
      const context: PersonalizationContext = await response.json();

      const requestHeaders = new Headers(request.headers);
      requestHeaders.set(
        'x-personalization-context',
        JSON.stringify(context)
      );

      return NextResponse.next({
        request: {
          headers: requestHeaders,
        },
      });
    }
  } catch (error) {
    console.error('Personalization middleware error:', error);
  }

  return NextResponse.next();
}

function getContentTypeFromPath(pathname: string): string {
  if (pathname === '/' || pathname === '/home') {
    return 'homepage';
  }
  if (pathname.startsWith('/search')) {
    return 'search';
  }
  if (pathname.startsWith('/product/') || pathname.startsWith('/part/')) {
    return 'product_detail';
  }
  if (pathname.startsWith('/category/')) {
    return 'category';
  }
  if (pathname.startsWith('/account/') || pathname.startsWith('/profile/')) {
    return 'account';
  }
  return 'page';
}

export function getPersonalizationContext(
  request: NextRequest
): PersonalizationContext | null {
  const contextHeader = request.headers.get('x-personalization-context');

  if (!contextHeader) {
    return null;
  }

  try {
    return JSON.parse(contextHeader);
  } catch (error) {
    console.error('Failed to parse personalization context:', error);
    return null;
  }
}

export async function withPersonalization<T>(
  request: NextRequest,
  handler: (context: PersonalizationContext) => Promise<T>
): Promise<T | null> {
  const context = getPersonalizationContext(request);

  if (!context) {
    return null;
  }

  return handler(context);
}

export async function getPersonalizedProps(
  userId: string,
  contentType: string,
  locale = 'en'
): Promise<any> {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/personalization/context`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId,
          contentType,
          locale,
        }),
      }
    );

    if (response.ok) {
      return response.json();
    }
  } catch (error) {
    console.error('Failed to get personalized props:', error);
  }

  return null;
}

export function applyPersonalizationToContent(
  content: any,
  context: PersonalizationContext
): any {
  if (!context || !context.personalizedData) {
    return content;
  }

  const rules = context.personalizedData.rules || [];

  let modifiedContent = { ...content };

  for (const rule of rules) {
    for (const action of rule.actions) {
      modifiedContent = applyAction(modifiedContent, action);
    }
  }

  return modifiedContent;
}

function applyAction(content: any, action: any): any {
  switch (action.type) {
    case 'hide':
      return hideElement(content, action.target);
    case 'show':
      return showElement(content, action.target);
    case 'replace':
      return replaceContent(content, action.target, action.value);
    case 'reorder':
      return reorderElements(content, action.target, action.value);
    default:
      return content;
  }
}

function hideElement(content: any, target: string): any {
  if (content.sections) {
    return {
      ...content,
      sections: content.sections.map((section: any) =>
        section.id === target ? { ...section, visible: false } : section
      ),
    };
  }
  return content;
}

function showElement(content: any, target: string): any {
  if (content.sections) {
    return {
      ...content,
      sections: content.sections.map((section: any) =>
        section.id === target ? { ...section, visible: true } : section
      ),
    };
  }
  return content;
}

function replaceContent(content: any, target: string, value: any): any {
  if (content.sections) {
    return {
      ...content,
      sections: content.sections.map((section: any) =>
        section.id === target ? { ...section, ...value } : section
      ),
    };
  }
  return content;
}

function reorderElements(content: any, target: string, order: string[]): any {
  if (content.sections) {
    const sectionsMap = new Map(
      content.sections.map((s: any) => [s.id, s])
    );
    return {
      ...content,
      sections: order
        .map((id) => sectionsMap.get(id))
        .filter((s) => s !== undefined),
    };
  }
  return content;
}
