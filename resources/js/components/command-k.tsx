// Plain "Ctrl K" shortcut hint, Laravel docs style (owner, 2026-12-22):
// muted text only, no pill, no background. Both Ctrl+K and Cmd+K open the
// palette; the label reads Ctrl K.
export function CommandK({ small = false }: { small?: boolean }) {
    return (
        <span
            aria-hidden="true"
            className={`text-muted-foreground leading-none font-medium whitespace-nowrap ${small ? 'text-[11px]' : 'text-[13px]'}`}
        >
            Ctrl K
        </span>
    );
}
