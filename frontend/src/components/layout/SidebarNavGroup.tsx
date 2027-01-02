import type { RemixiconComponentType } from "@remixicon/react";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

interface NavItem {
  title: string;
  icon: RemixiconComponentType;
  url: string;
}

interface SidebarNavGroupProps {
  label: string;
  items: NavItem[];
  currentPath: string;
  onNavigate: (url: string) => void;
}

export function SidebarNavGroup({
  label,
  items,
  currentPath,
  onNavigate,
}: SidebarNavGroupProps) {
  return (
    <SidebarGroup className="px-1 py-1.5">
      <SidebarGroupLabel className="text-xs font-normal h-7 px-3 text-muted-foreground">
        {label}
      </SidebarGroupLabel>
      <SidebarMenu className="gap-px">
        {items.map((item) => (
          <SidebarMenuItem key={item.title}>
            <SidebarMenuButton
              isActive={currentPath === item.url}
              onClick={() => onNavigate(item.url)}
              className="cursor-pointer h-8 px-3 gap-2.5 text-sm data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground"
            >
              <item.icon className="size-4" />
              <span>{item.title}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}
