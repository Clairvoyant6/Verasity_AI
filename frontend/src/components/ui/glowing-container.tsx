import { GlowingEffect } from "./glowing-effect";

export const GlowingContainer = ({ children }: { children: React.ReactNode }) => {
    return (
        <div className="relative border rounded-2xl md:rounded-3xl ">
            <GlowingEffect
                spread={40}
                glow={true}
                disabled={false}
                proximity={64}
                borderWidth={2}
                inactiveZone={0.01}
            />
            {children}
        </div>
    );
};