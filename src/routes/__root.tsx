import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/hooks/use-auth";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold">404</h1>
        <p className="mt-2 text-sm text-muted-foreground">Страница не найдена</p>
        <Link to="/" className="mt-6 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">На главную</Link>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Илья — мессенджер" },
      { name: "description", content: "Мессенджер Илья: личные и групповые чаты, файлы и фото в реальном времени." },
      { property: "og:title", content: "Илья — мессенджер" },
      { name: "twitter:title", content: "Илья — мессенджер" },
      { property: "og:description", content: "Мессенджер Илья: личные и групповые чаты, файлы и фото в реальном времени." },
      { name: "twitter:description", content: "Мессенджер Илья: личные и групповые чаты, файлы и фото в реальном времени." },
      { property: "og:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/e6cd6ec6-2ccf-4c1e-a8e5-c5983671f280/id-preview-bc15d3a2--ca6dbc58-7ad8-4ac6-bcd4-fb3b965d53b4.lovable.app-1778267429755.png" },
      { name: "twitter:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/e6cd6ec6-2ccf-4c1e-a8e5-c5983671f280/id-preview-bc15d3a2--ca6dbc58-7ad8-4ac6-bcd4-fb3b965d53b4.lovable.app-1778267429755.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <head><HeadContent /></head>
      <body>{children}<Scripts /></body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Outlet />
        <Toaster position="top-center" />
      </AuthProvider>
    </QueryClientProvider>
  );
}
