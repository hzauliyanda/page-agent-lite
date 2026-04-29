import { AlertCircle, Bug, SkipForward, Square, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { RecordedOperation } from '@/lib/scriptTypes'

export interface ExecutionError {
  step: RecordedOperation
  error: Error
  stepNumber: number
  totalSteps: number
}

interface ErrorDialogProps {
  open: boolean
  error: ExecutionError | null
  onRetry: () => void
  onSkip: () => void
  onStop: () => void
}

export function ErrorDialog({ open, error, onRetry, onSkip, onStop }: ErrorDialogProps) {
  if (!error) return null

  const { step, error: err, stepNumber, totalSteps } = error

  return (
    <Dialog open={open} onOpenChange={() => {/* Prevent closing without action */}}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-destructive" />
            <DialogTitle>Script Execution Failed</DialogTitle>
          </div>
          <DialogDescription>
            Step {stepNumber} of {totalSteps} encountered an error
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Step Information */}
          <div className="space-y-2">
            <h4 className="text-sm font-medium flex items-center gap-2">
              <Bug className="w-4 h-4" />
              Failed Step
            </h4>
            <div className="rounded-lg border bg-muted p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase text-muted-foreground">Action</span>
                <span className="text-sm font-mono font-semibold">{step.type}</span>
              </div>
              <div className="space-y-1">
                <span className="text-xs font-medium uppercase text-muted-foreground">XPath</span>
                <code className="block text-xs font-mono bg-background p-2 rounded break-all">
                  {step.xpath}
                </code>
              </div>
              {step.value && (
                <div className="space-y-1">
                  <span className="text-xs font-medium uppercase text-muted-foreground">Value</span>
                  <code className="block text-xs font-mono bg-background p-2 rounded break-all">
                    {step.value}
                  </code>
                </div>
              )}
              {step.options && Object.keys(step.options).length > 0 && (
                <div className="space-y-1">
                  <span className="text-xs font-medium uppercase text-muted-foreground">Options</span>
                  <code className="block text-xs font-mono bg-background p-2 rounded break-all">
                    {JSON.stringify(step.options, null, 2)}
                  </code>
                </div>
              )}
            </div>
          </div>

          {/* Error Details */}
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Error Details</h4>
            <div className="rounded-lg border bg-destructive/10 p-3">
              <p className="text-sm font-semibold text-destructive mb-1">{err.name}</p>
              <p className="text-sm text-destructive/90">{err.message}</p>
              {err.stack && (
                <details className="mt-2">
                  <summary className="text-xs cursor-pointer text-muted-foreground hover:text-foreground">
                    Show stack trace
                  </summary>
                  <pre className="mt-2 text-xs font-mono bg-background p-2 rounded overflow-x-auto">
                    {err.stack}
                  </pre>
                </details>
              )}
            </div>
          </div>

          {/* Help Text */}
          <div className="rounded-lg border bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">
              <strong className="text-foreground">What would you like to do?</strong>
            </p>
            <ul className="text-xs text-muted-foreground mt-2 space-y-1">
              <li>• <strong>Retry:</strong> Attempt this step again (useful if the element was temporarily unavailable)</li>
              <li>• <strong>Skip:</strong> Skip this step and continue with the rest of the script</li>
              <li>• <strong>Stop:</strong> Stop script execution and keep partial results</li>
            </ul>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button onClick={onStop} variant="destructive" className="cursor-pointer">
            <Square className="w-4 h-4 mr-2" />
            Stop
          </Button>
          <Button onClick={onSkip} variant="outline" className="cursor-pointer">
            <SkipForward className="w-4 h-4 mr-2" />
            Skip Step
          </Button>
          <Button onClick={onRetry} variant="default" className="cursor-pointer">
            <RotateCcw className="w-4 h-4 mr-2" />
            Retry
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
