"use client";

import NextLink from "next/link";
import {
  useCallback,
  useEffect,
} from "react";
import {
  usePathname,
  useRouter,
  useSearchParams as useNextSearchParams,
  useParams,
} from "next/navigation";

export { useParams };

export function Link({ to, children, ...props }) {
  return <NextLink href={to} {...props}>{children}</NextLink>;
}

export function NavLink({ to, end = false, className = "", children, ...props }) {
  const pathname = usePathname();
  const isRoot = to === "/";
  const active = isRoot
    ? pathname === "/"
    : pathname === to || (!end && pathname.startsWith(`${to}/`));

  return (
    <NextLink
      href={to}
      className={[className, active ? "active" : ""].filter(Boolean).join(" ")}
      aria-current={active ? "page" : undefined}
      {...props}
    >
      {children}
    </NextLink>
  );
}

export function useNavigate() {
  const router = useRouter();

  return useCallback((href, options = {}) => {
    if (options.replace) router.replace(href);
    else router.push(href);
  }, [router]);
}

export function useSearchParams() {
  const params = useNextSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const setParams = useCallback((nextParams, options = {}) => {
    const query = nextParams.toString();
    const href = query ? `${pathname}?${query}` : pathname;
    if (options.replace) router.replace(href, { scroll: false });
    else router.push(href, { scroll: false });
  }, [pathname, router]);

  return [params, setParams];
}

export function useLocation() {
  const pathname = usePathname();
  const params = useNextSearchParams();
  const search = params.toString();

  return { pathname, search: search ? `?${search}` : "" };
}

export function Navigate({ to, replace = false }) {
  const router = useRouter();

  useEffect(() => {
    if (replace) router.replace(to);
    else router.push(to);
  }, [replace, router, to]);

  return null;
}
