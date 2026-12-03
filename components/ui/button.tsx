/**
 * From react-native-reusables (MIT, founded-labs/react-native-reusables).
 * Adapted for Amlaki: Cairo font and right-to-left layout.
 */
import { TextClassContext } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

const buttonVariants = cva(
  cn(
    'group shrink-0 flex-row-reverse items-center justify-center gap-2 rounded-xl shadow-none',
    Platform.select({
      web: "focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive whitespace-nowrap outline-none transition-all focus-visible:ring-[3px] disabled:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
    })
  ),
  {
    variants: {
      variant: {
        default: cn(
          'bg-primary active:bg-primary/90 shadow-sm shadow-black/5',
          Platform.select({ web: 'hover:bg-primary/90' })
        ),
        destructive: cn(
          'bg-destructive active:bg-destructive/90 dark:bg-destructive/60 shadow-sm shadow-black/5',
          Platform.select({
            web: 'hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40',
          })
        ),
        outline: cn(
          'border-border bg-background active:bg-accent dark:bg-input/30 dark:border-input dark:active:bg-input/50 border shadow-sm shadow-black/5',
          Platform.select({
            web: 'hover:bg-accent dark:hover:bg-input/50',
          })
        ),
        secondary: cn(
          'bg-secondary active:bg-secondary/80 shadow-sm shadow-black/5',
          Platform.select({ web: 'hover:bg-secondary/80' })
        ),
        ghost: cn(
          'active:bg-accent dark:active:bg-accent/50',
          Platform.select({ web: 'hover:bg-accent dark:hover:bg-accent/50' })
        ),
        link: '',
      },
      size: {
        default: cn('h-12 px-4 py-2', Platform.select({ web: 'has-[>svg]:px-3' })),
        sm: cn('h-10 gap-1.5 rounded-xl px-4', Platform.select({ web: 'has-[>svg]:px-2.5' })),
        lg: cn('h-[52px] rounded-xl px-6', Platform.select({ web: 'has-[>svg]:px-4' })),
        icon: 'h-[46px] w-[46px] rounded-2xl',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

const buttonTextVariants = cva(
  cn(
    'text-foreground font-cairo-bold text-sm',
    Platform.select({ web: 'pointer-events-none transition-colors' })
  ),
  {
    variants: {
      variant: {
        default: 'text-primary-foreground',
        destructive: 'text-white',
        outline: cn(
          'group-active:text-accent-foreground',
          Platform.select({ web: 'group-hover:text-accent-foreground' })
        ),
        secondary: 'text-secondary-foreground',
        ghost: 'group-active:text-accent-foreground',
        link: cn(
          'text-primary group-active:underline',
          Platform.select({ web: 'underline-offset-4 hover:underline group-hover:underline' })
        ),
      },
      size: {
        default: '',
        sm: '',
        lg: '',
        icon: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

type ButtonProps = React.ComponentProps<typeof Pressable> & React.RefAttributes<typeof Pressable> & VariantProps<typeof buttonVariants>;

/**
 * On Android and iOS, NativeWind's className handling on Pressable swallows
 * onPress (the reason lib/_core/nativewind-pressable.ts exists). So natively
 * the styles live on a View and a plain Pressable covers it to take the touch.
 * The web keeps the original single Pressable with its hover and focus styles.
 */
function Button({ className, variant, size, style, children, ...props }: ButtonProps) {
  const classes = cn(props.disabled && 'opacity-50', buttonVariants({ variant, size }), className);
  if (Platform.OS === 'web') {
    return (
      <TextClassContext.Provider value={buttonTextVariants({ variant, size })}>
        <Pressable className={classes} role="button" style={style} {...props}>
          {children}
        </Pressable>
      </TextClassContext.Provider>
    );
  }
  return (
    <TextClassContext.Provider value={buttonTextVariants({ variant, size })}>
      <View className={cn(classes, 'overflow-hidden')} style={style as StyleProp<ViewStyle>}>
        {typeof children === 'function' ? children({ pressed: false, hovered: false }) : children}
        <Pressable
          role="button"
          accessibilityRole="button"
          {...props}
          style={({ pressed }) => [StyleSheet.absoluteFill, pressed && styles.pressed]}
        />
      </View>
    </TextClassContext.Provider>
  );
}

const styles = StyleSheet.create({
  pressed: { backgroundColor: 'rgba(0, 0, 0, 0.08)' },
});

export { Button, buttonTextVariants, buttonVariants };
export type { ButtonProps };
