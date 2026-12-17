<script lang="ts">
  import { ICON, type IconName } from "./icons";

  let { name, size = 16, stroke = "currentColor", fill = "none", width = 1.8 }: { name: IconName; size?: number; stroke?: string; fill?: string; width?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={stroke} stroke-width={width} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d={ICON[name]} />
</svg>
