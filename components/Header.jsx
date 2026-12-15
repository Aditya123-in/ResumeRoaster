import React from 'react';
import { useSession, signIn, signOut } from 'next-auth/react';
import Link from 'next/link';

const Header = () => {
  const { data: session } = useSession();

  return (
    <header className="border-b border-gray-200 bg-white shadow-sm">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" className="text-xl font-bold text-brand-600">
          Resume Roaster
        </Link>
        <nav className="flex items-center gap-6">
          <Link href="/" className="text-sm font-medium text-gray-600 hover:text-brand-600">
            Home
          </Link>
          <Link href="/upload" className="text-sm font-medium text-gray-600 hover:text-brand-600">
            Roast My Resume
          </Link>
          <Link href="/interview" className="text-sm font-medium text-gray-600 hover:text-brand-600">
            Mock Interview
          </Link>
          {session && (
            <>
              <Link href="/roasts" className="text-sm font-medium text-gray-600 hover:text-brand-600">
                My Roasts
              </Link>
              <Link href="/interviews" className="text-sm font-medium text-gray-600 hover:text-brand-600">
                My Interviews
              </Link>
            </>
          )}
          {session ? (
            <div className="flex items-center gap-3">
              {session.user?.image && (
                <img
                  src={session.user.image}
                  alt=""
                  className="h-8 w-8 rounded-full"
                />
              )}
              <span className="hidden text-sm text-gray-600 sm:inline">
                {session.user?.name || session.user?.email}
              </span>
              <button
                type="button"
                onClick={() => signOut()}
                className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-200"
              >
                Sign out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => signIn('google')}
              className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
              title="Sign in with Google to save roasts to your account"
            >
              Sign in with Google
            </button>
          )}
        </nav>
      </div>
    </header>
  );
};

export default Header;
