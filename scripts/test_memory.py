import unittest
from memory import symbols, allowed
class MemoryTests(unittest.TestCase):
    def test_symbols(self):
        self.assertIn((1,"hello"),list(symbols("function hello() {}")))
        self.assertIn((1,"/health"),list(symbols('app.get("/health", handler)')))
        self.assertIn((1,"clientes"),list(symbols("CREATE TABLE clientes (id int);")))
    def test_filter(self):
        self.assertFalse(allowed(".env"))
        self.assertFalse(allowed("credentials.json"))
        self.assertTrue(allowed("src/app.ts"))
if __name__=="__main__": unittest.main()
