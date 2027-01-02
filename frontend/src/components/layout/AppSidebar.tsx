import {
  RiDashboardLine,
  RiMegaphoneLine,
  RiLineChartLine,
  RiGroupLine,
  RiShoppingCartLine,
  RiBox1Line,
  RiFilter2Line,
  RiWebhookLine,
  RiMetaLine,
  RiPlayCircleLine,
  RiBuildingLine,
  RiRefundLine,
  RiGeminiLine,
  RiClaudeLine,
  RiTeamLine,
  RiRepeatLine,
  RiBankCardLine,
  RiPercentLine,
  RiLink,
} from "@remixicon/react";
import { useLocation, useNavigate } from "react-router-dom";
import { BrandLogo } from "@/components/BrandLogo";
import { useTheme } from "@/hooks/use-theme";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { SidebarNavGroup } from "./SidebarNavGroup";
import { SidebarUser } from "./SidebarUser";
import { AiTrainingProfile } from "./AiTrainingProfile";
import { getStoredUser } from "@/services/auth";
import { useAdvancedFeatures } from "@/contexts/AdvancedFeaturesContext";
import type { RemixiconComponentType } from "@remixicon/react";

type UserRole = "owner" | "admin" | "viewer";

interface NavItem {
  title: string;
  icon: RemixiconComponentType;
  url: string;
  roles?: UserRole[]; // if omitted, visible to all
  featureKey?: "stripe_enabled"; // ties to advanced features
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    label: "Análise",
    items: [
      { title: "Dashboard", icon: RiDashboardLine, url: "/dashboard" },
      { title: "Campanhas", icon: RiMegaphoneLine, url: "/campaigns" },
      { title: "Empresa", icon: RiBuildingLine, url: "/company" },
      { title: "Taxas", icon: RiPercentLine, url: "/fees", roles: ["owner", "admin"] },
      { title: "Assinatura", icon: RiRepeatLine, url: "/subscriptions", featureKey: "stripe_enabled" },
    ],
  },
  {
    label: "Comercial",
    items: [
      { title: "Vendas", icon: RiLineChartLine, url: "/sales" },
      { title: "Clientes", icon: RiGroupLine, url: "/customers" },
      { title: "Reembolsos", icon: RiRefundLine, url: "/refunds" },
      { title: "Recuperação", icon: RiShoppingCartLine, url: "/recovery" },
    ],
  },
  {
    label: "Produtos",
    items: [
      { title: "Produtos", icon: RiBox1Line, url: "/products", roles: ["owner", "admin", "viewer"] },
      { title: "Funil", icon: RiFilter2Line, url: "/funnel" },
    ],
  },
  {
    label: "Integrações",
    items: [
      { title: "Webhooks", icon: RiWebhookLine, url: "/platforms", roles: ["owner", "admin"] },
      { title: "Meta Ads", icon: RiMetaLine, url: "/facebook-ads", roles: ["owner", "admin"] },
      { title: "UTMs", icon: RiLink, url: "/utms" },
      { title: "Stripe", icon: RiBankCardLine, url: "/stripe", roles: ["owner", "admin"], featureKey: "stripe_enabled" },
    ],
  },
  {
    label: "MCP e inteligência artificial",
    items: [
      { title: "VTurb", icon: RiPlayCircleLine, url: "/vturb", roles: ["owner", "admin"] },
      { title: "Claude", icon: RiClaudeLine, url: "/claude", roles: ["owner", "admin"] },
      { title: "Gemini API", icon: RiGeminiLine, url: "/gemini", roles: ["owner", "admin"] },
    ],
  },
  {
    label: "Gestão",
    items: [
      { title: "Usuários", icon: RiTeamLine, url: "/users", roles: ["owner", "admin"] },
    ],
  },
];

function filterNavGroups(
  groups: NavGroup[],
  role: UserRole,
  features: Record<string, boolean>
): NavGroup[] {
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.roles && !item.roles.includes(role)) return false;
        if (item.featureKey && !features[item.featureKey]) return false;
        return true;
      }),
    }))
    .filter((group) => group.items.length > 0);
}

export function AppSidebar() {
  useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const user = getStoredUser();
  const role: UserRole = user?.role ?? "owner";
  const { features } = useAdvancedFeatures();

  const visibleGroups = filterNavGroups(navGroups, role, { ...features });

  return (
    <Sidebar
      variant="floating"
      collapsible="none"
      className="h-full min-h-0 shrink-0 overflow-hidden border-r border-sidebar-border"
    >
      <SidebarHeader className="shrink-0 px-5 pb-4 pt-5">
        <BrandLogo className="w-36 max-w-full" />
      </SidebarHeader>
      <SidebarContent role="region" aria-label="Menu lateral do GPTracking" tabIndex={0}
        className="gap-0 overflow-x-hidden overflow-y-auto overscroll-y-contain px-2 [scrollbar-gutter:stable]">
        {visibleGroups.map((group) => (
          <SidebarNavGroup
            key={group.label}
            label={group.label}
            items={group.items}
            currentPath={location.pathname}
            onNavigate={(url: string) => navigate(url)}
          />
        ))}
        <SidebarFooter className="mt-auto shrink-0 px-0 py-2">
          <AiTrainingProfile />
          <SidebarUser />
        </SidebarFooter>
      </SidebarContent>
    </Sidebar>
  );
}
