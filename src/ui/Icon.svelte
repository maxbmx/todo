<script lang="ts">
  import { icons, type IconName } from "./icons";
  let { name, size = 20, color = "currentColor" }: { name: IconName; size?: number; color?: string } = $props();
</script>

<span class="icon" style:width="{size}px" style:height="{size}px" style:color={color}>{@html icons[name]}</span>
