import ExpoModulesCore
import StoreKit

private let plusProduct = "payplace.plus.monthly"
private let lifetimeProduct = "payplace.plus.lifetime"
private enum StoreFailure: LocalizedError {
  case unavailable, unverified, account
  var errorDescription: String? {
    switch self {
    case .unavailable: return "Apple hasn’t made PayPlace Plus available in this storefront yet."
    case .unverified: return "Apple could not verify this purchase."
    case .account: return "Verify the PayPlace email used for this purchase."
    }
  }
}

public class PayPlaceStoreModule: Module {
  private var listener: Task<Void, Never>?
  public func definition() -> ModuleDefinition {
    Name("PayPlaceStore")
    Events("storeChanged")
    OnStartObserving {
      self.listener = Task {
        for await entry in Transaction.updates {
          if case .verified(let transaction) = entry, [plusProduct, lifetimeProduct].contains(transaction.productID) {
            self.sendEvent("storeChanged", [:])
          }
        }
      }
    }
    OnStopObserving { self.listener?.cancel(); self.listener = nil }
    OnDestroy { self.listener?.cancel() }
    AsyncFunction("environment") { () async -> String in
      if #available(iOS 16.0, *), let entry = try? await AppTransaction.shared, case .verified(let app) = entry {
        return app.environment == .production ? "Production" : "Sandbox"
      }
      return Bundle.main.appStoreReceiptURL?.lastPathComponent == "sandboxReceipt" ? "Sandbox" : "Production"
    }
    AsyncFunction("price") { () async throws -> String in
      guard let item = try await Product.products(for: [plusProduct]).first, item.type == .autoRenewable else { throw StoreFailure.unavailable }
      return item.displayPrice
    }
    AsyncFunction("purchase") { (account: String) async throws -> [String:String] in
      guard let token = UUID(uuidString: account) else { throw StoreFailure.account }
      guard let item = try await Product.products(for: [plusProduct]).first, item.type == .autoRenewable else { throw StoreFailure.unavailable }
      let outcome = try await item.purchase(options: [.appAccountToken(token)])
      switch outcome {
      case .success(let result):
        guard case .verified(let transaction) = result, transaction.productID == plusProduct, transaction.appAccountToken == token else { throw StoreFailure.unverified }
        return ["status":"verified", "signedTransaction":result.jwsRepresentation, "id":String(transaction.id)]
      case .pending: return ["status":"pending"]
      case .userCancelled: return ["status":"cancelled"]
      @unknown default: throw StoreFailure.unavailable
      }
    }
    AsyncFunction("restore") { () async throws in try await AppStore.sync() }
    AsyncFunction("receipts") { (account: String) async throws -> [[String:String]] in
      guard let token = UUID(uuidString: account) else { throw StoreFailure.account }
      var records: [UInt64: [String:String]] = [:]
      for await entry in Transaction.currentEntitlements {
        if case .verified(let t) = entry, t.productID == plusProduct, t.appAccountToken == token {
          records[t.id] = ["id":String(t.id), "signedTransaction":entry.jwsRepresentation]
        }
      }
      for await entry in Transaction.unfinished {
        if case .verified(let t) = entry, t.productID == plusProduct, t.appAccountToken == token {
          records[t.id] = ["id":String(t.id), "signedTransaction":entry.jwsRepresentation]
        }
      }
      return Array(records.values)
    }
    AsyncFunction("lifetimeReceipts") { (account: String) async throws -> [[String:String]] in
      guard let token = UUID(uuidString: account) else { throw StoreFailure.account }
      var records: [UInt64: [String:String]] = [:]
      for await entry in Transaction.currentEntitlements {
        if case .verified(let t) = entry, t.productID == lifetimeProduct, t.productType == .nonConsumable,
           t.ownershipType == .purchased, t.revocationDate == nil, t.appAccountToken == nil || t.appAccountToken == token {
          records[t.id] = ["id":String(t.id), "signedTransaction":entry.jwsRepresentation]
        }
      }
      for await entry in Transaction.unfinished {
        if case .verified(let t) = entry, t.productID == lifetimeProduct, t.productType == .nonConsumable,
           t.ownershipType == .purchased, t.revocationDate == nil, t.appAccountToken == nil || t.appAccountToken == token {
          records[t.id] = ["id":String(t.id), "signedTransaction":entry.jwsRepresentation]
        }
      }
      return Array(records.values)
    }
    AsyncFunction("finishLifetime") { (id: String, account: String) async in
      guard let token = UUID(uuidString: account) else { return }
      for await entry in Transaction.unfinished {
        if case .verified(let t) = entry, t.productID == lifetimeProduct, t.productType == .nonConsumable,
           t.ownershipType == .purchased, t.revocationDate == nil,
           String(t.id) == id, t.appAccountToken == nil || t.appAccountToken == token {
          await t.finish()
          return
        }
      }
    }
    AsyncFunction("finish") { (id: String, account: String) async in
      guard let token = UUID(uuidString: account) else { return }
      for await entry in Transaction.unfinished {
        if case .verified(let t) = entry, t.productID == plusProduct, String(t.id) == id, t.appAccountToken == token {
          await t.finish()
          return
        }
      }
    }
  }
}
