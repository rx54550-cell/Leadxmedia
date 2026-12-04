import type { IconWeight, IconProps as PhosphorProps } from "@phosphor-icons/react";
import { ArrowRight as PArrowRight } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { SealCheck as PSealCheck } from "@phosphor-icons/react/dist/ssr/SealCheck";
import { Money as PMoney } from "@phosphor-icons/react/dist/ssr/Money";
import { Check as PCheck } from "@phosphor-icons/react/dist/ssr/Check";
import { Coins as PCoins } from "@phosphor-icons/react/dist/ssr/Coins";
import { CreditCard as PCreditCard } from "@phosphor-icons/react/dist/ssr/CreditCard";
import { Globe as PGlobe } from "@phosphor-icons/react/dist/ssr/Globe";
import { ShieldCheck as PShieldCheck } from "@phosphor-icons/react/dist/ssr/ShieldCheck";
import { Star as PStar } from "@phosphor-icons/react/dist/ssr/Star";
import { Target as PTarget } from "@phosphor-icons/react/dist/ssr/Target";
import { TrendUp as PTrendUp } from "@phosphor-icons/react/dist/ssr/TrendUp";
import { Trophy as PTrophy } from "@phosphor-icons/react/dist/ssr/Trophy";
import { UserPlus as PUserPlus } from "@phosphor-icons/react/dist/ssr/UserPlus";
import { Users as PUsers } from "@phosphor-icons/react/dist/ssr/Users";
import { Wallet as PWallet } from "@phosphor-icons/react/dist/ssr/Wallet";
import { Clock as PClock } from "@phosphor-icons/react/dist/ssr/Clock";
import { CircleNotch as PCircleNotch } from "@phosphor-icons/react/dist/ssr/CircleNotch";
import { ChatCircle as PChatCircle } from "@phosphor-icons/react/dist/ssr/ChatCircle";
import { Play as PPlay } from "@phosphor-icons/react/dist/ssr/Play";
import { X as PX } from "@phosphor-icons/react/dist/ssr/X";
import { List as PList } from "@phosphor-icons/react/dist/ssr/List";
import type * as React from "react";

/**
 * The marketing site's icons, and nothing else.
 *
 * The full `@leadxmedia/ui/icons` barrel exports ~110 glyphs. Every public page
 * that imported from it pulled the entire set into its first-load chunk (~290 KB)
 * because the module is shared with the dashboard/admin. This entry keeps the
 * landing page's icon graph to the 21 glyphs it actually renders, so the rest of
 * the icon library stays out of `/`.
 */
export type IconProps = Omit<React.SVGProps<SVGSVGElement>, "ref"> & {
  size?: number;
  /** Accepted for older call sites; Phosphor uses `weight` instead. */
  strokeWidth?: number;
  weight?: IconWeight;
};
export type Icon = React.ComponentType<IconProps>;

function make(P: React.ComponentType<PhosphorProps>, name: string): Icon {
  const C = ({ size = 16, strokeWidth: _s, weight = "regular", ...rest }: IconProps) => (
    <P size={size} weight={weight} {...(rest as PhosphorProps)} />
  );
  C.displayName = name;
  return C;
}

export const ArrowRight = make(PArrowRight, "ArrowRight");
export const BadgeCheck = make(PSealCheck, "BadgeCheck");
export const Banknote = make(PMoney, "Banknote");
export const Check = make(PCheck, "Check");
export const Coins = make(PCoins, "Coins");
export const CreditCard = make(PCreditCard, "CreditCard");
export const Globe = make(PGlobe, "Globe");
export const ShieldCheck = make(PShieldCheck, "ShieldCheck");
export const Star = make(PStar, "Star");
export const Target = make(PTarget, "Target");
export const TrendUp = make(PTrendUp, "TrendUp");
export const Trophy = make(PTrophy, "Trophy");
export const UserPlus = make(PUserPlus, "UserPlus");
export const Users = make(PUsers, "Users");
export const Wallet = make(PWallet, "Wallet");
export const Clock = make(PClock, "Clock");
export const Loader2 = make(PCircleNotch, "Loader2");
export const MessageSquare = make(PChatCircle, "MessageSquare");
export const Play = make(PPlay, "Play");
export const X = make(PX, "X");
export const Menu = make(PList, "Menu");
