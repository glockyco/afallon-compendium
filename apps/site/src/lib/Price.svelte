<script lang="ts">
  import { base } from '$app/paths';
  import type { Price } from '@afallon/contracts/public';
  import { formatNumber } from './format';

  export let price: Price;
  export let showName = false;
  /** The surrounding heading already identifies the currency. */
  export let showIcon = true;

  $: currency = price.currency;
  $: icon = currency.key === null ? undefined : currency.icon;
  $: currencyName = currency.key === null ? currency.label : currency.name;
</script>

<!-- A price flows with the text around it: the amount sits on the line's baseline and the coin centers on the letters. -->
<span class="c-price">{#if showIcon && icon}<img src={`${base}/data/${icon.url}`} width={icon.width} height={icon.height} alt={currencyName} loading="lazy" />{/if}{formatNumber(price.amount)}{#if showName}&nbsp;<slot name="currency" {currency}>{currencyName}</slot>{/if}</span>
