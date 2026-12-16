package com.bseb.revisionnotes.print

internal object PrintMathSanitizer {

    fun jsonEscape(value: String): String {
        val out = StringBuilder(value.length + 12)
        for (ch in value) {
            when (ch) {
                '\\' -> out.append("\\\\")
                '"' -> out.append("\\\"")
                '\n' -> out.append("\\n")
                '\r' -> out.append("\\r")
                '\t' -> out.append("\\t")
                '<' -> out.append("\\u003C")
                '>' -> out.append("\\u003E")
                else -> out.append(ch)
            }
        }
        return out.toString()
    }

    private val rawLatexDetectRegex = Regex(
        """\u20D7|\$[^$\n]{1,260}\$|\\%|\\(?:frac|vec|hat|bar|overline|sqrt|text|mathrm|mathbf|operatorname|mathbb|xrightarrow|varepsilon|epsilon|alpha|beta|gamma|Delta|delta|rho|sigma|omega|theta|phi|Phi|lambda|mu|nu|tau|pi|oint|int|sum|infty|times|cdot|pm|leq|le|geq|ge|neq|ne|approx|propto|Rightarrow|rightarrow|to|rightleftharpoons|circ|AA|sin|cos|tan|log|ln)\b|\*\*[^*\n]{1,220}\*\*|[A-Za-zΦΔεμλσρθωΩαβγτΛχ°]_(?:\{[^{}]{1,16}\}|1/2|[A-Za-z0-9+-]{1,12}(?![A-Za-z0-9_]))|[A-Za-z0-9)\]]\^(?:\{[^{}]{1,14}\}|[-+]?[A-Za-z0-9]{1,8}(?![A-Za-z0-9]))"""
    )

    private val combiningVecTokenRegex = Regex("""(d[A-Za-z]|[A-Za-z]{1,2}|[τμωαβγΔΦΩρσλ])\u20D7""")

    private fun convertLatexSnippet(expr: String, allowHtml: Boolean = false): String {
        val supMap = mapOf(
            '0' to '⁰', '1' to '¹', '2' to '²', '3' to '³', '4' to '⁴',
            '5' to '⁵', '6' to '⁶', '7' to '⁷', '8' to '⁸', '9' to '⁹',
            '+' to '⁺', '-' to '⁻', 'n' to 'ⁿ', 'i' to 'ⁱ', 'T' to 'ᵀ', '°' to '°'
        )
        val subMap = mapOf(
            '0' to '₀', '1' to '₁', '2' to '₂', '3' to '₃', '4' to '₄',
            '5' to '₅', '6' to '₆', '7' to '₇', '8' to '₈', '9' to '₉',
            '+' to '₊', '-' to '₋', 'a' to 'ₐ', 'e' to 'ₑ', 'h' to 'ₕ',
            'i' to 'ᵢ', 'j' to 'ⱼ', 'k' to 'ₖ', 'l' to 'ₗ', 'm' to 'ₘ',
            'n' to 'ₙ', 'o' to 'ₒ', 'p' to 'ₚ', 'r' to 'ᵣ', 's' to 'ₛ',
            't' to 'ₜ', 'u' to 'ᵤ', 'v' to 'ᵥ', 'x' to 'ₓ'
        )
        var s = expr
            .replace("\\\u20D7tau", if (allowHtml) """<span class="math-vec">τ</span>""" else "τ")
            .replace(combiningVecTokenRegex) { m ->
                val v = m.groupValues[1]
                if (allowHtml) """<span class="math-vec">$v</span>""" else v
            }
            .replace("\u20D7", "")
            .replace("\\%", "%")
            .replace(Regex("""\\(?:text|mathrm|mathbf|operatorname)\{([^{}]*)\}"""), "$1")
            .replace(Regex("""\\xrightarrow\{([^{}]*)\}""")) { m ->
                val lbl = m.groupValues[1].trim()
                if (lbl.isNotEmpty()) " —($lbl)→ " else " → "
            }
            .replace(Regex("""\\vec\{([^{}]+)\}""")) { m ->
                val v = m.groupValues[1].trim()
                if (allowHtml) """<span class="math-vec">$v</span>""" else v
            }
            .replace(Regex("""\\hat\{([^{}]+)\}""")) { m -> "${m.groupValues[1].trim()}\u0302" }
            .replace(Regex("""\\(?:bar|overline)\{([^{}]+)\}""")) { m -> "${m.groupValues[1].trim()}\u0304" }
            .replace(Regex("""\\(?:d|t)?frac\{([^{}]+)\}\{([^{}]+)\}""")) { m ->
                val n = m.groupValues[1].trim()
                val d = m.groupValues[2].trim()
                when ("$n/$d") {
                    "1/2" -> "½"
                    "1/4" -> "¼"
                    "3/4" -> "¾"
                    else -> if (allowHtml) {
                        """<span class="math-frac"><span class="math-num">$n</span><span class="math-den">$d</span></span>"""
                    } else {
                        val ns = if (n.any { it == '+' || it == '-' || it == ' ' }) "($n)" else n
                        val ds = if (d.any { it == '+' || it == '-' || it == ' ' || it == '/' || it == '*' }) "($d)" else d
                        "$ns/$ds"
                    }
                }
            }
            .replace(Regex("""\\sqrt\{([^{}]+)\}""")) { m -> "√(${m.groupValues[1].trim()})" }
            .replace(Regex("""\\rightleftharpoons\b"""), "⇌")
            .replace(Regex("""\\Leftrightarrow\b|\\iff\b"""), "⇔")
            .replace(Regex("""\\leftrightarrow\b"""), "↔")
            .replace(Regex("""\\Rightarrow\b"""), "⇒")
            .replace(Regex("""\\rightarrow\b|\\to\b"""), "→")
            .replace(Regex("""\\varepsilon\b|\\epsilon\b"""), "ε")
            .replace(Regex("""\\alpha\b"""), "α")
            .replace(Regex("""\\beta\b"""), "β")
            .replace(Regex("""\\gamma\b"""), "γ")
            .replace(Regex("""\\Delta\b"""), "Δ")
            .replace(Regex("""\\delta\b"""), "δ")
            .replace(Regex("""\\rho\b"""), "ρ")
            .replace(Regex("""\\Sigma\b"""), "Σ")
            .replace(Regex("""\\sigma\b"""), "σ")
            .replace(Regex("""\\Omega\b"""), "Ω")
            .replace(Regex("""\\omega\b"""), "ω")
            .replace(Regex("""\\theta\b"""), "θ")
            .replace(Regex("""\\Phi\b"""), "Φ")
            .replace(Regex("""\\phi\b|\\varphi\b"""), "φ")
            .replace(Regex("""\\lambda\b"""), "λ")
            .replace(Regex("""\\mu\b"""), "μ")
            .replace(Regex("""\\nu\b"""), "ν")
            .replace(Regex("""\\tau\b"""), "τ")
            .replace(Regex("""\\eta\b"""), "η")
            .replace(Regex("""\\pi\b"""), "π")
            .replace(Regex("""\\chi\b"""), "χ")
            .replace(Regex("""\\oint\b"""), "∮")
            .replace(Regex("""\\int\b"""), "∫")
            .replace(Regex("""\\sum\b"""), "∑")
            .replace(Regex("""\\infty\b"""), "∞")
            .replace(Regex("""\\times\b"""), "×")
            .replace(Regex("""\\cdot\b"""), "·")
            .replace(Regex("""\\pm\b"""), "±")
            .replace(Regex("""\\leq?\b"""), "≤")
            .replace(Regex("""\\geq?\b"""), "≥")
            .replace(Regex("""\\neq?\b"""), "≠")
            .replace(Regex("""\\approx\b"""), "≈")
            .replace(Regex("""\\propto\b"""), "∝")
            .replace(Regex("""\\circ\b"""), "°")
            .replace(Regex("""\\AA\b"""), "Å")
            .replace(Regex("""\\(sin|cos|tan|cot|sec|csc|log|ln|lim)\b"""), "$1")
            .replace(Regex("""\\(?:left|right)\b"""), "")
            .replace(Regex("""\\[,;: ]"""), " ")
            .replace("\\!", "")
            .replace(Regex("""\*\*([^*\n]{1,220}?)\*\*"""), if (allowHtml) "<strong>$1</strong>" else "$1")
        s = s.replace(Regex("""([A-Za-z0-9)\]])\^(?:\{([^{}]{1,14})\}|([-+]?[A-Za-z0-9°]{1,8})(?![A-Za-z0-9]))""")) { m ->
            val base = m.groupValues[1]
            val v = (m.groupValues[2].ifEmpty { m.groupValues[3] }).trim()
            if (v == "°") "$base°"
            else if (allowHtml) "$base<sup>$v</sup>"
            else if (v.all { it in supMap }) base + v.map { supMap[it]!! }.joinToString("")
            else "$base^$v"
        }
        s = s.replace(Regex("""([A-Za-zΦΔεμλσρθωΩαβγτΛχ°])_(?:\{([^{}]{1,16})\}|(1/2|[A-Za-z0-9+-]{1,12})(?![A-Za-z0-9_]))""")) { m ->
            val base = m.groupValues[1]
            val v = (m.groupValues[2].ifEmpty { m.groupValues[3] }).trim()
            if (v == "1/2") if (allowHtml) "${base}<sub>1/2</sub>" else "${base}₁/₂"
            else if (allowHtml) "${base}<sub>$v</sub>"
            else if (v.all { it in subMap }) base + v.map { subMap[it]!! }.joinToString("")
            else "${base}_$v"
        }
        return s.replace(Regex("""\\([{}])"""), "$1").replace(Regex("""\s{2,}"""), " ").trim()
    }

    fun sanitizeMathPlain(text: String, allowHtml: Boolean = false): String {
        if (!rawLatexDetectRegex.containsMatchIn(text)) return text
        var out = text
            .replace(Regex("""\$\$([\s\S]+?)\$\$""")) { m -> convertLatexSnippet(m.groupValues[1], allowHtml) }
            .replace(Regex("""\$([^$\n]{1,260}?)\$""")) { m -> convertLatexSnippet(m.groupValues[1], allowHtml) }
        if (rawLatexDetectRegex.containsMatchIn(out)) {
            out = convertLatexSnippet(out, allowHtml)
        }
        return out
    }

    private val containerTagRegex = Regex("""</?(div|section)\b[^>]*>""", RegexOption.IGNORE_CASE)
    private val escapedInlineMathTagRegex = Regex("""&lt;(/?)(sup|sub)&gt;""", RegexOption.IGNORE_CASE)

    fun balanceHtmlContainerTags(html: String): String {
        if (html.isEmpty()) return html
        var divDepth = 0
        var secDepth = 0
        val out = StringBuilder(html.length + 32)
        var last = 0
        for (m in containerTagRegex.findAll(html)) {
            val tag = m.value
            val name = m.groupValues[1].lowercase()
            val isClose = tag.startsWith("</")
            val isSelfClosing = !isClose && tag.endsWith("/>")
            out.append(html, last, m.range.first)
            if (!isSelfClosing) {
                if (name == "div") {
                    if (!isClose) {
                        divDepth++
                        out.append(tag)
                    } else if (divDepth > 0) {
                        divDepth--
                        out.append(tag)
                    }
                } else if (name == "section") {
                    if (!isClose) {
                        secDepth++
                        out.append(tag)
                    } else if (secDepth > 0) {
                        secDepth--
                        out.append(tag)
                    }
                }
            } else {
                out.append(tag)
            }
            last = m.range.last + 1
        }
        out.append(html, last, html.length)
        while (divDepth-- > 0) out.append("</div>")
        while (secDepth-- > 0) out.append("</section>")
        return out.toString()
    }

    private fun restoreBalancedInlineMathTags(escaped: String): String {
        if (!escaped.contains("&lt;", ignoreCase = true)) return escaped
        var supDepth = 0
        var subDepth = 0
        val out = StringBuilder(escaped.length)
        var last = 0
        for (m in escapedInlineMathTagRegex.findAll(escaped)) {
            out.append(escaped, last, m.range.first)
            val isClose = m.groupValues[1] == "/"
            val name = m.groupValues[2].lowercase()
            if (name == "sup") {
                if (!isClose) {
                    supDepth++
                    out.append("<sup>")
                } else if (supDepth > 0) {
                    supDepth--
                    out.append("</sup>")
                } else {
                    out.append(m.value)
                }
            } else {
                if (!isClose) {
                    subDepth++
                    out.append("<sub>")
                } else if (subDepth > 0) {
                    subDepth--
                    out.append("</sub>")
                } else {
                    out.append(m.value)
                }
            }
            last = m.range.last + 1
        }
        out.append(escaped, last, escaped.length)
        while (supDepth-- > 0) out.append("</sup>")
        while (subDepth-- > 0) out.append("</sub>")
        return out.toString()
            .replace(
                Regex("""&lt;span\s+class=(?:&quot;|'|&#39;)math-(vec|frac|num|den)(?:&quot;|'|&#39;)&gt;([\s\S]*?)&lt;/span&gt;""", RegexOption.IGNORE_CASE)
            ) { m ->
                "<span class=\"math-${m.groupValues[1].lowercase()}\">${m.groupValues[2]}</span>"
            }
    }

    private fun sanitizeMathRespectingTags(cleaned: String): String {
        if (!rawLatexDetectRegex.containsMatchIn(cleaned)) return cleaned
        val svgSplitRegex = Regex("""(<svg\b[\s\S]*?</svg>)""", RegexOption.IGNORE_CASE)
        val tagRegex = Regex("""</?[a-zA-Z][a-zA-Z0-9-]*(?:\s+(?:[^"'<>]|"[^"]*"|'[^']*')*)?\s*/?>""")
        val finalOut = StringBuilder(cleaned.length)
        var segLast = 0
        fun processSegment(seg: String, isSvg: Boolean) {
            val allowHtml = !isSvg
            var last = 0
            var subSupDepth = 0
            for (match in tagRegex.findAll(seg)) {
                if (match.range.first > last) {
                    val slice = seg.substring(last, match.range.first)
                    finalOut.append(
                        if (subSupDepth > 0) slice.replace("\\%", "%").replace("\\\u20D7tau", "τ").replace("\u20D7", "")
                        else sanitizeMathPlain(slice, allowHtml)
                    )
                }
                val tag = match.value
                if (Regex("""^<(?:sub|sup)\b""", RegexOption.IGNORE_CASE).containsMatchIn(tag)) subSupDepth++
                else if (Regex("""^</(?:sub|sup)>""", RegexOption.IGNORE_CASE).containsMatchIn(tag)) subSupDepth = maxOf(0, subSupDepth - 1)
                finalOut.append(tag)
                last = match.range.last + 1
            }
            if (last < seg.length) {
                val tail = seg.substring(last)
                finalOut.append(
                    if (subSupDepth > 0) tail.replace("\\%", "%").replace("\\\u20D7tau", "τ").replace("\u20D7", "")
                    else sanitizeMathPlain(tail, allowHtml)
                )
            }
        }
        for (m in svgSplitRegex.findAll(cleaned)) {
            if (m.range.first > segLast) processSegment(cleaned.substring(segLast, m.range.first), false)
            processSegment(m.value, true)
            segLast = m.range.last + 1
        }
        if (segLast < cleaned.length) processSegment(cleaned.substring(segLast), false)
        return finalOut.toString()
    }

    private val DANGEROUS_BLOCK_REGEX = Regex(
        """<\s*(script|foreignObject|iframe|object|embed|applet)\b[\s\S]*?</\s*\1\s*>|<\s*(script|foreignObject|iframe|object|embed|applet)\b[^>]*/?\s*>""",
        RegexOption.IGNORE_CASE,
    )
    private val EVENT_ATTR_REGEX = Regex(
        """\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)""",
        RegexOption.IGNORE_CASE,
    )
    private val UNSAFE_URI_ATTR_REGEX = Regex(
        """\b(href|src|xlink:href|action|formaction)\s*=\s*(?:"\s*(?:javascript|vbscript|data\s*:\s*text/html)[^"]*"|'\s*(?:javascript|vbscript|data\s*:\s*text/html)[^']*')""",
        RegexOption.IGNORE_CASE,
    )

    fun sanitizeMathHtml(html: String): String {
        val rawCleaned = html
            .replace(DANGEROUS_BLOCK_REGEX, "")
            .replace(EVENT_ATTR_REGEX, "")
            .replace(UNSAFE_URI_ATTR_REGEX, """$1="#"""")
            .replace(Regex("""<div class="diagram-(?:tools|controls)[^"]*"[^>]*>[\s\S]*?</div>""", RegexOption.IGNORE_CASE), "")
            .replace(Regex("""<button\b[^>]*>[^<]*(?:Replace with NCERT Photo|Restore SVG)[^<]*</button>""", RegexOption.IGNORE_CASE), "")
        val cleaned = balanceHtmlContainerTags(rawCleaned)
        return sanitizeMathRespectingTags(cleaned)
    }

    fun escapeHtml(text: String): String {
        val escapedRaw = text
            .replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
        val withInlineMathTags = restoreBalancedInlineMathTags(escapedRaw)
        return sanitizeMathRespectingTags(withInlineMathTags)
    }
}
