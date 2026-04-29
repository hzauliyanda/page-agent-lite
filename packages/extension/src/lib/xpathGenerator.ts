/**
 * Generate smart XPath for element, prioritizing stable attributes
 */

export interface XPathResult {
  xpath: string
  unstable: boolean
}

export function generateSmartXPath(element: HTMLElement): XPathResult {
  const tagName = element.tagName.toLowerCase()

  // 1. Check ID (most stable)
  if (element.id) {
    return {
      xpath: `//${tagName}[@id='${escapeXPathString(element.id)}']`,
      unstable: false,
    }
  }

  // 2. Check name attribute for form elements
  if (tagName === 'input' || tagName === 'textarea') {
    const name = element.getAttribute('name')
    if (name) {
      return {
        xpath: `//${tagName}[@name='${escapeXPathString(name)}']`,
        unstable: false,
      }
    }

    const type = element.getAttribute('type')
    if (type) {
      return {
        xpath: `//${tagName}[@type='${escapeXPathString(type)}']`,
        unstable: false,
      }
    }
  }

  // 3. Check ARIA attributes
  const ariaLabel = element.getAttribute('aria-label')
  if (ariaLabel) {
    return {
      xpath: `//${tagName}[@aria-label='${escapeXPathString(ariaLabel)}']`,
      unstable: false,
    }
  }

  const ariaRole = element.getAttribute('role')
  if (ariaRole) {
    const attrs = [`@role='${escapeXPathString(ariaRole)}'`]

    // Add other attributes to strengthen selector
    const type = element.getAttribute('type')
    if (type) {
      attrs.push(`@type='${escapeXPathString(type)}'`)
    }

    return {
      xpath: `//${tagName}[${attrs.join(' and ')}]`,
      unstable: false,
    }
  }

  // 4. Check data-* attributes
  const dataAttrs = [
    'data-testid',
    'data-test-id',
    'data-qa',
    'data-cy',
    'data-component',
  ]

  for (const attr of dataAttrs) {
    const value = element.getAttribute(attr)
    if (value) {
      return {
        xpath: `//${tagName}[@${attr}='${escapeXPathString(value)}']`,
        unstable: false,
      }
    }
  }

  // 5. Combine multiple attributes
  const attrs: string[] = []

  if (element.className) {
    const firstClass = getFirstClassName(element.className)
    if (firstClass) {
      attrs.push(`contains(@class, '${escapeXPathString(firstClass)}')`)
    }
  }

  const type = element.getAttribute('type')
  if (type) {
    attrs.push(`@type='${escapeXPathString(type)}'`)
  }

  const name = element.getAttribute('name')
  if (name) {
    attrs.push(`@name='${escapeXPathString(name)}'`)
  }

  const role = element.getAttribute('role')
  if (role) {
    attrs.push(`@role='${escapeXPathString(role)}'`)
  }

  if (attrs.length >= 2) {
    return {
      xpath: `//${tagName}[${attrs.join(' and ')}]`,
      unstable: false,
    }
  }

  if (attrs.length === 1) {
    return {
      xpath: `//${tagName}[${attrs[0]}]`,
      unstable: false,
    }
  }

  // 6. Fallback to text content (marked as unstable)
  const text = getTextContent(element)
  if (text) {
    return {
      xpath: `//${tagName}[contains(text(), '${escapeXPathString(text)}')]`,
      unstable: true,
    }
  }

  // 7. Use parent path (least preferred)
  return generateParentPath(element)
}

function escapeXPathString(str: string): string {
  return str.replace(/'/g, "\\'")
}

function getFirstClassName(className: string): string | null {
  const classes = className.trim().split(/\s+/)
  return classes[0] || null
}

function getTextContent(element: HTMLElement): string | null {
  const text = element.textContent?.trim()
  if (!text) return null

  // Return first 30 chars max
  return text.substring(0, 30)
}

function generateParentPath(element: HTMLElement): XPathResult {
  // Use index-based path as last resort
  let current: HTMLElement | null = element
  const path: string[] = []

  while (current && current.tagName !== 'BODY') {
    const tagName = current.tagName.toLowerCase()

    // Get position among siblings
    let index = 1
    let sibling = current.previousElementSibling
    while (sibling) {
      if (sibling.tagName === current.tagName) {
        index++
      }
      sibling = sibling.previousElementSibling
    }

    path.push(`${tagName}[${index}]`)
    current = current.parentElement
  }

  path.push('/html')
  path.reverse()

  return {
    xpath: '/' + path.join('/'),
    unstable: true,
  }
}

/**
 * Check if XPath selector matches element
 */
export function validateXPath(xpath: string, element: HTMLElement): boolean {
  try {
    const result = document.evaluate(
      xpath,
      document,
      null,
      XPathResult.FIRST_ORDERED_NODE_TYPE,
      null
    )
    return result.singleNodeValue === element
  } catch {
    return false
  }
}
