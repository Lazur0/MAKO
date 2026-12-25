import {
  Dropdown,
  DropdownItem,
  type DropdownItemProps,
  type DropdownProps,
  type SingleDropdownOption,
} from "@decky/ui";
import { useEffect, useRef, useState } from "react";
import type { ComponentType, ReactNode, Ref } from "react";
import { MakoFocusable, type MakoNavigationHandle } from "./MakoUi";

/** The parts of Steam's Dropdown class component used here. */
interface SteamDropdownControl {
  state?: { bOpened?: boolean };
  HideMenu?: () => void;
}

type NavigationHandle = MakoNavigationHandle & { BFocusWithin?: () => boolean };

/** Ignore a second press that arrives right after a choice. */
export const DROPDOWN_REOPEN_GUARD_MS = 400;
const FOCUS_CHECKS_MS = [60, 350, 900];
const CATCH_UP_MS = 200;
const SCROLLED_AWAY_PX = 60;

/**
 * Keep Steam's menu steady while a game runs.
 *
 * Steam hides and builds an open menu again whenever its value or options
 * change, and live updates change them during play. The menu therefore keeps
 * the values it opened with until it closes. Closing it only restores browser
 * focus, while the in-game Quick Access Menu highlights Steam's own virtual
 * focus, so that is restored here when nothing else took it.
 */
function useSteadyDropdown(props: DropdownProps) {
  const control = useRef<SteamDropdownControl | null>(null);
  const navigation = useRef<NavigationHandle>(null);
  const container = useRef<HTMLDivElement>(null);
  const shown = useRef(props);
  const closedAt = useRef(0);
  const chosenAt = useRef<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [, refresh] = useState(0);

  const menuOpen = () =>
    chosenAt.current === null && control.current?.state?.bOpened === true;
  if (!menuOpen()) shown.current = props;
  const { rgOptions, selectedOption, disabled } = shown.current;
  const outdated = shown.current !== props;

  useEffect(() => {
    if (!outdated) return;
    const timer = setInterval(() => {
      if (!menuOpen()) refresh((count) => count + 1);
    }, CATCH_UP_MS);
    return () => clearInterval(timer);
  }, [outdated]);

  const clearTimers = () => {
    for (const timer of timers.current.splice(0)) clearTimeout(timer);
  };
  useEffect(() => clearTimers, []);

  const restoreFocus = () => {
    const handle = navigation.current;
    const element = container.current;
    if (!handle || !element?.isConnected || handle.BFocusWithin?.()) return;
    // The player scrolled away; taking focus would pull the page back.
    if (
      Math.abs(element.getBoundingClientRect().top - closedAt.current) >
      SCROLLED_AWAY_PX
    )
      return;
    // The player already moved on, or Steam restored the highlight itself.
    if (element.ownerDocument.querySelector(".gpfocus")) return;
    handle.TakeFocus();
  };
  const afterClose = () => {
    clearTimers();
    closedAt.current = container.current?.getBoundingClientRect().top ?? 0;
    timers.current = FOCUS_CHECKS_MS.map((delay) =>
      setTimeout(() => {
        if (chosenAt.current !== null && control.current?.state?.bOpened)
          control.current.HideMenu?.();
        restoreFocus();
      }, delay),
    );
  };

  return {
    control,
    navigation,
    container,
    menu: {
      rgOptions,
      selectedOption,
      disabled,
      contextMenuPositionOptions: {
        ...props.contextMenuPositionOptions,
        onCancel: afterClose,
      },
      // Steam skips opening only for an explicit false.
      onMenuWillOpen: () =>
        chosenAt.current === null ||
        Date.now() - chosenAt.current >= DROPDOWN_REOPEN_GUARD_MS,
      onMenuOpened: () => {
        chosenAt.current = null;
        clearTimers();
        props.onMenuOpened?.();
      },
      onChange: (option: SingleDropdownOption) => {
        chosenAt.current = Date.now();
        afterClose();
        props.onChange?.(option);
      },
    },
  };
}

function DropdownFocusGroup({
  navigation,
  container,
  children,
}: {
  navigation: Ref<NavigationHandle>;
  container: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  return (
    <div ref={container} style={{ width: "100%" }}>
      <MakoFocusable navRef={navigation} style={{ width: "100%" }}>
        {children}
      </MakoFocusable>
    </div>
  );
}

// Decky types the class component as a function, which hides its ref.
const SteamDropdown = (props: DropdownProps & { control: Ref<unknown> }) => {
  const { control, ...rest } = props;
  const Control = Dropdown as ComponentType<
    DropdownProps & { ref?: Ref<unknown> }
  >;
  return <Control {...rest} ref={control} />;
};

/** Steam's Dropdown; use it instead of importing Dropdown directly. */
export function MakoDropdown(props: DropdownProps) {
  const { control, navigation, container, menu } = useSteadyDropdown(props);
  return (
    <DropdownFocusGroup navigation={navigation} container={container}>
      <SteamDropdown {...props} {...menu} control={control} />
    </DropdownFocusGroup>
  );
}

/** Steam's DropdownItem; use it instead of importing DropdownItem directly. */
export function MakoDropdownItem(props: DropdownItemProps) {
  const { control, navigation, container, menu } = useSteadyDropdown(props);
  const Item = DropdownItem as ComponentType<
    DropdownItemProps & { dropDownControlRef?: Ref<unknown> }
  >;
  return (
    <DropdownFocusGroup navigation={navigation} container={container}>
      <Item {...props} {...menu} dropDownControlRef={control} />
    </DropdownFocusGroup>
  );
}
