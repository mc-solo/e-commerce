import AppLogo from '@/components/app-logo';
import { type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, Plus } from 'lucide-react';

export default function Welcome() {
    const { auth } = usePage<SharedData>().props;

    return (
        <>
            <Head title="ET COM እጅ በእጅ" />
            <div className="bg-background text-foreground flex min-h-svh flex-col">
                <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
                    <AppLogo />
                    <nav className="flex items-center gap-2 text-sm font-medium">
                        {auth.user?.id ? (
                            <Link
                                href={route('home')}
                                className="bg-brand text-black hover:bg-brand-hover inline-flex min-h-11 items-center rounded-full px-5 font-semibold transition"
                            >
                                Open marketplace
                            </Link>
                        ) : (
                            <>
                                <Link
                                    href={route('login')}
                                    className="hover:bg-accent inline-flex min-h-11 items-center rounded-full border px-5 transition"
                                >
                                    Log in
                                </Link>
                                <Link
                                    href={route('register')}
                                    className="bg-brand text-black hover:bg-brand-hover inline-flex min-h-11 items-center rounded-full px-5 font-semibold transition"
                                >
                                    Register
                                </Link>
                            </>
                        )}
                    </nav>
                </header>

                <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:py-20">
                    <div>
                        <p className="text-brand-text text-[11px] font-semibold tracking-[0.18em] uppercase">
                            ET COM · እጅ በእጅ
                        </p>
                        <h1 className="mt-4 text-5xl font-semibold tracking-tight text-balance sm:text-6xl">
                            Buy and sell. Hand to hand.
                        </h1>
                        <p className="text-muted-foreground mt-5 max-w-md text-base leading-relaxed sm:text-lg">
                            Simple listings from people near you, all over Ethiopia. Post for free, talk to the seller
                            directly, meet and trade.
                        </p>
                        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                            <Link
                                href={route('home')}
                                className="bg-brand text-black hover:bg-brand-hover inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-7 font-semibold transition"
                            >
                                Browse listings <ArrowRight className="h-4 w-4" />
                            </Link>
                            <Link
                                href={route('products.create')}
                                className="hover:bg-accent inline-flex min-h-12 items-center justify-center gap-2 rounded-full border px-7 font-semibold transition"
                            >
                                <Plus className="h-4 w-4" /> Post an item
                            </Link>
                        </div>
                    </div>

                    <div className="bg-brand flex aspect-[4/3] items-center justify-center rounded-3xl p-10 lg:aspect-auto lg:h-full lg:min-h-[420px]">
                        <div className="rounded-3xl bg-white px-8 py-6 shadow-sm">
                            <img
                                src="/brand/logo.svg"
                                alt="ET COM እጅ በእጅ"
                                draggable={false}
                                className="w-56 select-none sm:w-72"
                            />
                        </div>
                    </div>
                </main>

                <footer className="border-border/60 border-t">
                    <div className="text-muted-foreground mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-sm sm:px-6">
                        <span>ET COM · እጅ በእጅ</span>
                        <span>Buy and sell in Ethiopia</span>
                    </div>
                </footer>
            </div>
        </>
    );
}
