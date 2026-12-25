<script lang="ts">
  import { ICON, type IconName } from "./icons";

  // Ikony hairline: linia zawsze grubości 1 px, niezależnie od rozmiaru.
  let { name, size = 16, stroke = "currentColor", fill = "none" }: { name: IconName; size?: number; stroke?: string; fill?: string } = $props();
  const width = $derived(24 / size);
</script>

<svg width={size} height={size} viewBox="0 0 24 24" style:fill={fill} style:stroke={stroke} stroke-width={width} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d={ICON[name]} />
</svg>
