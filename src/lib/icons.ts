import { createElement } from "react"
import { GiPlainArrow } from "react-icons/gi"
import type { IconBaseProps } from "react-icons"

import { cn } from "@/lib/utils"

// The app's only icon source: game-icons.net (CC BY 3.0, credited in the README and on the auth pages),
// exported under the names the code used before, so call sites read naturally.
export {
    GiAnticlockwiseRotation as RotateCcw,
    GiBookshelf as Library,
    GiBrokenShield as XCircle,
    GiBullseye as Target,
    GiCancel as X,
    GiCheckedShield as CheckCircle2,
    GiCheckMark as Check,
    GiCircle as Circle,
    GiClockwiseRotation as RefreshCw,
    GiCloudUpload as UploadCloud,
    GiConversation as MessageSquareText,
    GiCrossedSwords as BookOpenCheck,
    GiCrossedSwords as Swords,
    GiExitDoor as LogOut,
    GiEyeTarget as Eye,
    GiFastForwardButton as FastForward,
    GiFlame as Flame,
    GiGears as Settings2,
    GiHamburgerMenu as Menu,
    GiHamburgerMenu as PanelLeft,
    GiKimono as Shirt,
    GiMeditation as Layers3,
    GiMoon as Moon,
    GiPadlock as Lock,
    GiPagoda as LayoutDashboard,
    GiPapers as Copy,
    GiPaperPlane as Send,
    GiPerson as User,
    GiSightDisabled as EyeOff,
    GiSparkles as Sparkles,
    GiSun as Sun,
    GiTempleDoor as Settings,
    GiTempleGate as GraduationCap,
    GiTiedScroll as FileText,
    GiTrashCan as Trash2,
    GiWizardFace as Bot,
    GiWoodenSign as FileQuestion,
    GiYinYang as Loader2Icon,
} from "react-icons/gi"

// game-icons' plain arrow points down; turn it for the directions the UI needs
const arrow = (rotate: string) => (props: IconBaseProps) =>
    createElement(GiPlainArrow, { ...props, className: cn(rotate, props.className) })
export const ArrowRight = arrow("-rotate-90")
export const ChevronRight = arrow("-rotate-90")
export const ArrowLeft = arrow("rotate-90")
